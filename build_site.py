"""Turn the dashboard into plain files for GitHub Pages (which cannot run Python).

    py build_site.py --out <folder> [--base /repo-name] [--update]

app.py stays the one place to edit pages, lessons and news topics. This script imports it, writes every page as
a file, and saves the data the pages used to ask the server for. static_api.js answers those requests in the browser.
--base    the address the site sits under, e.g. /gw-dashboard for https://name.github.io/gw-dashboard/
--update  also fetch today's news and refresh old Market Research data (the GitHub job uses this; a PC build does not)
"""
import argparse, json, os, re, shutil, sys, time

HERE = os.path.dirname(os.path.abspath(__file__))
WAIT_RESEARCH = 25 * 60   # longest wait for the Wikipedia downloads, in seconds
_ROUTES = "assets|api|site-data|university|simulators|apps|trends|research|standards|battle-lab|wargaming|tools|static_api"
_LINK = re.compile(r"""(["'`(])/(?=(?:%s)(?:[/.?#"'`)]))""" % _ROUTES)
_HOME_LINK = re.compile(r"""href=(["'])/\1""")

# Wording that was only true with a server behind the page: (old, new)
NEWS_TEXT = [("Could not reach the server. The free host may be waking up; reload in a minute.",
              "Could not load the news. Check your connection and reload.")]
RESEARCH_TEXT = [("Could not reach the server. Try again.", "Could not load the data. Check your connection and try again.")]
STANDARDS_TEXT = [
    ("Could not reach the server.", "Could not load this standard. Check your connection."),
    ("'Added by team'", "'Added'"), ("'● Team notes'", "'● My notes'"), ("section('Team notes'", "section('My notes (saved in this browser only)'"),
    ("'Team notes for '", "'My notes for '"),
    (" Note: GitHub storage is not set up, so added standards and notes may be lost when the host restarts.",
     " Standards and notes you add are saved in this browser only."),
]
TOOLS_TEXT = [("with team notes", "with your own notes")]


def write(path, data):
    os.makedirs(os.path.dirname(path), exist_ok=True)
    with open(path, "w", encoding="utf-8", newline="\n") as f:
        f.write(data if isinstance(data, str) else json.dumps(data, ensure_ascii=False, separators=(",", ":")))


def rebase(text, base):
    """Point links such as /assets/x.js at the folder the site is served from."""
    return _HOME_LINK.sub(lambda m: 'href="%s/"' % base, _LINK.sub(lambda m: m.group(1) + base + "/", text))


def reword(text, pairs):
    for old, new in pairs:
        if old not in text:
            print("WARNING: text to replace not found, check build_site.py:", old[:60])
        text = text.replace(old, new)
    return text


def copy_tree(src, dst, base, skip=()):
    for folder, dirs, files in os.walk(src):
        dirs[:] = [d for d in dirs if d != "__pycache__"]
        for name in files:
            a = os.path.join(folder, name)
            rel = os.path.relpath(a, src).replace("\\", "/")
            if rel in skip or name.lower().endswith((".md", ".py")):
                continue
            b = os.path.join(dst, rel)
            os.makedirs(os.path.dirname(b), exist_ok=True)
            if name.endswith((".js", ".html", ".css")):
                with open(a, encoding="utf-8") as f:
                    write(b, rebase(f.read(), base))
            else:
                shutil.copyfile(a, b)


def refresh(app, update):
    """Bring news and research data up to date, then wait for the background downloads app.py starts."""
    app.ensure_loaded()
    unreachable = "unreachable" in app.state["store_note"]
    if update and unreachable:
        print("WARNING: saved news history could not be read; skipping today's update so it is not overwritten.")
    elif update and app.update_due():
        ok = app.run_update()
        print("News update:", "saved" if ok else app.state["error"], "|", app.state["store_note"])
    before = {t: v.get("at") for t, v in app.RS["data"].items()}
    if update:
        app.research_daily()
    end = time.time() + WAIT_RESEARCH
    time.sleep(1)
    while time.time() < end and (app.RS["queue"] or app.RS["thread"] is not None):
        time.sleep(1)
    print("Research groups ready: %d of %d" % (len(app.RS["data"]), len(app.RESEARCH_TYPES)))
    return before


def research_data(app):
    core, export = {}, {}
    for t in app.RESEARCH_TYPES:
        rows = []
        for e in app.RS["data"].get(t, {}).get("entries", []):
            g = e["raw"].get("Guidance", "")
            rows.append({"t": e["title"], "u": app.wiki_url(e["title"]), "i": e.get("image", ""), "p": app._photo_url(e),
                         "s": " · ".join(x for x in (e.get("origin"), e.get("manufacturer")) if x),
                         "o": e.get("platform_text", "")[:120], "raw": e["raw"],
                         "num": {r[4]: e["num"][r[4]] for r in app.NUMERIC if e["num"].get(r[4])},
                         "seeker": sorted(app.classify(g, app.SEEKER_RX)), "guidance": sorted(app.classify(g, app.GUIDANCE_RX)),
                         "platform": sorted(app.classify(e.get("platform_text", ""), app.PLATFORM_RX))})
            if e["title"] not in export:
                cells, ad = app.export_column(e, False), app.export_column(e, True)
                export[e["title"]] = {"c": cells, "ad": ad[2:4]}   # only the two altitude rows differ for air defence
        core[t] = rows
    options = {"types": list(app.RESEARCH_TYPES), "seekers": list(app.SEEKER), "guidance": list(app.GUIDANCE), "platforms": list(app.PLATFORMS)}
    return ({"options": options, "rows": [r[0] for r in app.SPEC_ROWS], "entries": core},
            {"rows": app.EXPORT_ROWS, "airDefence": list(app.AIR_DEFENCE_TYPES), "notFound": app.NOT_FOUND, "cells": export})


def news_data(app):
    with app.app.test_client() as c:
        out = {"": c.get("/api/news").get_json()}
        for t in app.NEWS_TOPICS:
            out[t] = c.get("/api/news", query_string={"topic": t}).get_json()
    for v in out.values():
        v["updating"] = False
    return out


def standards_data(app, out):
    notes = sum(1 for v in app.store["std_notes"].values() if v)
    if notes:
        print("NOTE: %d saved team note(s) were left out, because this site is public." % notes)
    app.store["std_notes"] = {}   # in memory only
    with app.app.test_client() as c:
        d = c.get("/api/standards").get_json()
        d["persistent"] = False
        d["details"] = {}
        for s in d["standards"]:
            key = app.std_key(s["num"])
            j = c.get("/api/standards/detail", query_string={"num": s["num"]}).get_json()
            d["details"][key] = {"overview": j["overview"], "search": j["search"]}
            if s["has_search"]:
                import gzip
                with gzip.open(app.std_index_path(s["num"]), "rt", encoding="utf-8") as f:
                    write(os.path.join(out, "site-data", "standards", key + ".json"), json.load(f))
    return d


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--out", required=True)
    ap.add_argument("--base", default="")
    ap.add_argument("--update", action="store_true")
    a = ap.parse_args()
    base = "/" + a.base.strip("/") if a.base.strip("/") else ""
    out = os.path.abspath(a.out)
    if os.path.exists(out) and os.listdir(out):
        sys.exit("The output folder is not empty: " + out)
    os.chdir(HERE)
    if not a.update:                       # a PC build never touches the saved data on GitHub
        os.environ.pop("GH_TOKEN", None)
    os.environ.pop("GW_PASSWORD", None)    # a static site has no login
    import app
    local_save = app.RS_CACHE_FILE

    def save_cache():                      # local file only; GitHub gets one save at the end
        with open(local_save, "w") as f:
            json.dump(app.RS["data"], f)
    app.save_cache = save_cache

    before = refresh(app, a.update)
    if a.update and app.GH_TOKEN and app.GH_REPO and {t: v.get("at") for t, v in app.RS["data"].items()} != before:
        app._save_cache_gh()

    def page(route, text, api=False):
        if api:
            text = text.replace("<head>", '<head><script src="/static_api.js"></script>', 1)
        write(os.path.join(out, *route.strip("/").split("/"), "index.html"), rebase(text, base))

    page("/", app.LANDING)
    page("/apps", app.HOME)
    page("/university", app.UNIVERSITY_PAGE)
    page("/wargaming", app.WARGAMING_PAGE)
    page("/tools", reword(app.TOOLS_PAGE, TOOLS_TEXT))
    page("/battle-lab", app.BATTLE_HTML)
    page("/trends", reword(app.PAGE, NEWS_TEXT), api=True)
    page("/research", reword(app.RESEARCH_PAGE, RESEARCH_TEXT), api=True)
    page("/standards", reword(app.STANDARDS_PAGE, STANDARDS_TEXT), api=True)
    page("/simulators", '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><title>Wargaming</title>'
         '<meta http-equiv="refresh" content="0;url=%s/wargaming/"></head><body><a href="/wargaming">Wargaming</a></body></html>' % base)
    for c in app.CLASSES:
        page("/university/" + c["slug"], app.class_page(c))
    for slug, folder in app.COURSE_DIRS.items():   # the lesson page takes the folder's address, so its old index is left out
        copy_tree(folder, os.path.join(out, "university", slug), base, skip=("index.html",))
    for slug, folder in app.SIM_DIRS.items():
        copy_tree(folder, os.path.join(out, "simulators", slug), base)
    copy_tree(app.ASSETS_DIR, os.path.join(out, "assets"), base)
    with open(os.path.join(HERE, "static_api.js"), encoding="utf-8") as f:
        write(os.path.join(out, "static_api.js"), rebase(f.read(), base))
    write(os.path.join(out, "404.html"), rebase(
        '<!DOCTYPE html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">'
        '<title>Page not found</title></head><body style="background:#0d1216;color:#d9e2d6;font:18px sans-serif;padding:40px 20px">'
        '<h1>Page not found</h1><p><a href="/" style="color:#e3b34a">Go to the ATLAS home page</a></p></body></html>', base))

    core, export = research_data(app)
    write(os.path.join(out, "site-data", "research.json"), core)
    write(os.path.join(out, "site-data", "research_export.json"), export)
    write(os.path.join(out, "site-data", "news.json"), news_data(app))
    write(os.path.join(out, "site-data", "standards.json"), standards_data(app, out))
    n = sum(len(f) for _, _, f in os.walk(out))
    print("Built %d files in %s (base address: %s/)" % (n, out, base))


if __name__ == "__main__":
    main()
