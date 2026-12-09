"""Generate the Jameenx inner pages: retail.html, commercial.html, invest.html,
property-care.html, insights.html and list-property.html.

index.html is hand-edited; apply_integrate.py pulls the shared header, menu,
footer and "Talk to us" dialog from here so every page carries the same ones.

Run:  python gen_pages.py <path-to-Jameenx>
"""
import sys
from html import escape
from pathlib import Path
from urllib.parse import quote

IMG = "https://images.unsplash.com/photo-{id}?w={w}&q=70&auto=format&fit=crop"
NL = chr(10)
PHONE_HREF = "tel:+917702688776"
PHONE_TEXT = "+91 77026 88776"
EMAIL = "neha.khan@sesit.in"

BRAND = '''<img class="brand-mark" src="https://raw.githubusercontent.com/Fazer1010/JameenX/main/POC/assets/img/logo.png" alt="" width="500" height="160">'''

ARROW_SVG = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M5 12h14"/><path d="m12 5 7 7-7 7"/></svg>'
MENU_SVG = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" aria-hidden="true"><path d="M4 7h16"/><path d="M4 12h16"/><path d="M4 17h16"/></svg>'
PHONE_SVG = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 16.92v3a2 2 0 0 1-2.18 2 19.79 19.79 0 0 1-8.63-3.07 19.5 19.5 0 0 1-6-6 19.79 19.79 0 0 1-3.07-8.67A2 2 0 0 1 4.11 2h3a2 2 0 0 1 2 1.72 12.84 12.84 0 0 0 .7 2.81 2 2 0 0 1-.45 2.11L8.09 9.91a16 16 0 0 0 6 6l1.27-1.27a2 2 0 0 1 2.11-.45 12.84 12.84 0 0 0 2.81.7A2 2 0 0 1 22 16.92z"/></svg>'
MAIL_SVG = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect width="20" height="16" x="2" y="4" rx="2"/><path d="m22 7-8.97 5.7a1.94 1.94 0 0 1-2.06 0L2 7"/></svg>'
CHAT_SVG = '<svg class="icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M7.9 20A9 9 0 1 0 4 16.1L2 22Z"/></svg>'

# ---------------------------------------------------------------------------
# Shared chrome
# ---------------------------------------------------------------------------
# (key, href, label, class). "nav-more" links fold into the Menu on narrower screens.
NAV = [
    ("retail", "retail.html", "Residential", ""),
    ("commercial", "commercial.html", "Commercial", ""),
    ("invest", "invest.html", "NRI &amp; investments", "nav-more"),
    ("care", "property-care.html", "Property care", "nav-more"),
    ("insights", "insights.html", "Insights", "nav-more"),
    ("about", "index.html#about", "About", "nav-more"),
    ("contact", "index.html#contact", "Contact", ""),
]


def _href(href, home):
    """On the home page, links to its own sections stay as #anchors."""
    return href.replace("index.html#", "#") if home else href


def nav_links(current=None, home=False, indent="        "):
    out = []
    for key, href, label, cls in NAV:
        c = f' class="{cls}"' if cls else ""
        cur = ' aria-current="page"' if key == current else ""
        out.append(f'<a{c} href="{_href(href, home)}"{cur}>{label}</a>')
    return (NL + indent).join(out)


def menu_panel(current=None, home=False):
    links = []
    for key, href, label, _ in NAV:
        cur = ' aria-current="page"' if key == current else ""
        links.append(f'    <a href="{_href(href, home)}"{cur}>{label}</a>')
    cur = ' aria-current="page"' if current == "list" else ""
    return f'''  <!-- Menu for narrower screens; opened by any [data-menu-btn] -->
  <nav class="menu-panel" id="site-menu" data-menu aria-label="Site" hidden>
{NL.join(links)}
    <a href="list-property.html"{cur}>List your property</a>
    <a class="menu-call" href="{PHONE_HREF}">{PHONE_SVG} {PHONE_TEXT}</a>
  </nav>'''


def menu_button(extra_class=""):
    cls = f"menu-btn {extra_class}".strip()
    return f'<button type="button" class="{cls}" data-menu-btn aria-expanded="false" aria-controls="site-menu">{MENU_SVG}<span>Menu</span></button>'


def topbar(current=None, home=False):
    vis = "" if home else " is-visible"
    brand_href = "#top" if home else "index.html"
    book = "#contact" if home else "index.html#contact"
    return f'''  <header class="topbar{vis}" data-topbar>
    <div class="topbar-inner">
      <a class="brand" href="{brand_href}" aria-label="Jameenx home">
        {BRAND}
      </a>
      <nav class="topbar-nav" aria-label="Main">
        {nav_links(current, home)}
      </nav>
      <div class="topbar-actions">
        <a class="btn btn-dark btn-sm" href="{book}">Book a visit</a>
        {menu_button()}
      </div>
    </div>
  </header>
{menu_panel(current, home)}'''


def footer(home=False):
    brand_href = "#top" if home else "index.html"
    a = lambda h: _href(h, home)
    logo = BRAND.replace("logo.png", "logo-light.png")
    return f'''  <footer class="footer">
    <div class="container footer-inner">
      <div>
        <a class="brand" href="{brand_href}" aria-label="Jameenx home">
          {logo}
        </a>
        <p class="footer-tag">Property brokers in Hyderabad.</p>
        <p class="footer-contact"><a href="{PHONE_HREF}">{PHONE_TEXT}</a> · <a href="mailto:{EMAIL}">{EMAIL}</a></p>
      </div>
      <nav class="footer-nav" aria-label="Footer">
        <a href="retail.html">Residential</a>
        <a href="commercial.html">Commercial</a>
        <a href="invest.html">NRI &amp; investments</a>
        <a href="property-care.html">Property care</a>
        <a href="insights.html">Insights</a>
        <a href="list-property.html">List your property</a>
        <a href="{a("index.html#about")}">About</a>
        <a href="{a("index.html#contact")}">Contact</a>
      </nav>
      <p class="footer-copy">&copy; <span data-year>2026</span> Jameenx. All rights reserved.</p>
    </div>
  </footer>'''


def talk(home=False):
    contact = "#contact" if home else "index.html#contact"
    return f'''  <!-- "Talk to us": a floating button that opens a short list of journeys -->
  <button type="button" class="talk-btn" data-talk-open aria-haspopup="dialog">{CHAT_SVG}<span>Talk to us</span></button>
  <dialog class="talk" data-talk aria-labelledby="talk-title">
    <div class="talk-inner">
      <button type="button" class="talk-close" data-talk-close aria-label="Close">&times;</button>
      <h2 id="talk-title">What can we <em>help with?</em></h2>
      <ul class="talk-list">
        <li><a href="retail.html">A flat to buy or rent</a></li>
        <li><a href="commercial.html#brief">Office, shop or showroom space</a></li>
        <li><a href="invest.html#consult">Investing, or buying from abroad</a></li>
        <li><a href="property-care.html#request">Someone to look after my property</a></li>
        <li><a href="list-property.html#list">Selling or letting out my property</a></li>
      </ul>
      <p class="talk-foot">Or just call: <a href="{PHONE_HREF}">{PHONE_TEXT}</a>, or <a href="{contact}">write to us</a>.</p>
    </div>
  </dialog>'''


def head(title, desc):
    return f'''<!DOCTYPE html>
<html lang="en" data-side="retail">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <title>{escape(title)}</title>
  <meta name="description" content="{escape(desc)}">
  <meta name="theme-color" content="#061b46">
  <link rel="icon" href="https://raw.githubusercontent.com/Fazer1010/JameenX/main/POC/favicon.ico" sizes="48x48">
  <link rel="icon" href="https://raw.githubusercontent.com/Fazer1010/JameenX/main/POC/assets/img/favicon-32.png" sizes="32x32" type="image/png">
  <link rel="icon" href="https://raw.githubusercontent.com/Fazer1010/JameenX/main/POC/assets/img/favicon-192.png" sizes="192x192" type="image/png">
  <link rel="apple-touch-icon" href="https://raw.githubusercontent.com/Fazer1010/JameenX/main/POC/assets/img/apple-touch-icon.png">
  <link rel="preconnect" href="https://fonts.googleapis.com">
  <link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
  <link rel="preconnect" href="https://images.unsplash.com">
  <link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Inter:wght@400;500;600;700;800&display=swap">
  <link rel="stylesheet" href="assets/css/jameenx.css">
</head>'''


def shell(*, title, desc, current, main, body_class=""):
    bc = f' class="{body_class}"' if body_class else ""
    return f'''{head(title, desc)}
<body{bc}>
  <a class="skip-link" href="#main">Skip to content</a>

{topbar(current)}

  <main id="main">
{main}
  </main>

{footer()}

{talk()}

  <script src="assets/js/site.js" defer></script>
</body>
</html>
'''


def plain_hero(crumb, h1, lede, actions):
    acts = "\n            ".join(actions)
    return f'''    <div class="page-hero page-hero-plain">
      <div class="page-hero-inner">
        <div class="page-hero-copy">
          <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">{crumb}</span></nav>
          <h1 class="page-title">{h1}</h1>
          <p class="page-lede">{lede}</p>
          <div class="page-hero-actions">
            {acts}
          </div>
        </div>
      </div>
    </div>'''


# ---------------------------------------------------------------------------
# Forms: every enquiry form opens the visitor's email app (no backend).
# site.js reads each field's <span> label into the email body.
# ---------------------------------------------------------------------------
def field(name, label, kind="text", options=None, required=False, auto=None, placeholder=None, extra=""):
    req = " required" if required else ""
    ac = f' autocomplete="{auto}"' if auto else ""
    ph = f' placeholder="{placeholder}"' if placeholder else ""
    if kind == "select":
        opts = "".join(
            f'<option value="{escape(v)}">{t}</option>' for v, t in ((o, o) if isinstance(o, str) else o for o in options)
        )
        inner = f'<select name="{name}"{extra}>{opts}</select>'
    elif kind == "textarea":
        inner = f'<textarea name="{name}" rows="4" data-enquiry-message{ph}></textarea>'
    else:
        inner = f'<input type="{kind}" name="{name}"{ac}{ph}{req}{extra}>'
    return f'<label class="field"><span>{label}</span>{inner}</label>'


def row(*fields):
    return '<div class="field-row">' + "".join(fields) + "</div>"


def mail_form(subject, blocks, message_ph, submit="Send"):
    people = [
        row(field("name", "Name", required=True, auto="name"),
            field("phone", "Phone", "tel", auto="tel", placeholder="+91 or your country code")),
        field("email", "Email", "email", required=True, auto="email"),
    ]
    items = people + list(blocks) + [field("message", "Anything else", "textarea", placeholder=message_ph)]
    body = (NL + "          ").join(items)
    return f'''        <form class="form" data-enquiry-form data-to="{EMAIL}" data-subject="{escape(subject)}" novalidate>
          {body}
          <p class="form-error" data-form-error hidden>Please add your name and a valid email.</p>
          <button type="submit" class="btn btn-clay">{submit} {ARROW_SVG}</button>
          <p class="form-note">This opens your email app with the details filled in, addressed to {EMAIL}.</p>
        </form>'''


def form_section(sid, h2, lede, form, extra=""):
    return f'''    <section class="section form-section" id="{sid}" aria-labelledby="{sid}-title">
      <div class="container contact-grid">
        <div class="contact-intro">
          <h2 class="section-title" id="{sid}-title">{h2}</h2>
          <p class="section-lede">{lede}</p>
          <ul class="contact-list">
            <li>{PHONE_SVG}<a href="{PHONE_HREF}">{PHONE_TEXT}</a></li>
            <li>{MAIL_SVG}<a href="mailto:{EMAIL}">{EMAIL}</a></li>
          </ul>{extra}
        </div>

{form}
      </div>
    </section>'''


def steps_section(h2, steps, sid=None):
    lis = "".join(
        f'''
          <li>
            <span class="step-num">{i:02d}</span>
            <h3>{t}</h3>
            <p>{d}</p>
          </li>''' for i, (t, d) in enumerate(steps, 1)
    )
    idattr = f' id="{sid}"' if sid else ""
    label = h2.replace("<em>", "").replace("</em>", "")
    return f'''    <section class="section process"{idattr} aria-label="{label}">
      <div class="container">
        <div class="section-head">
          <h2 class="section-title">{h2}</h2>
        </div>
        <ol class="steps">{lis}
        </ol>
      </div>
    </section>'''


def text_cards(items, cols=4):
    out = []
    for title, text, link in items:
        lk = f'{NL}            <a class="link-arrow service-link" href="{link[0]}">{link[1]}</a>' if link else ""
        out.append(f'''          <article class="service">
            <h3>{title}</h3>
            <p>{text}</p>{lk}
          </article>''')
    cls = "service-grid" + (" service-grid-3" if cols == 3 else "")
    return f'        <div class="{cls}">{NL}' + NL.join(out) + f'{NL}        </div>'


# ---------------------------------------------------------------------------
# Listing pages (retail.html, commercial.html)
# ---------------------------------------------------------------------------
def commercial_brief():
    return form_section(
        "brief", "Send us your <em>brief</em>",
        "Company, size and timing is enough to start. We&rsquo;ll come back with what fits, including spaces we don&rsquo;t advertise.",
        mail_form("Jameenx commercial brief", [
            field("company", "Company or brand", auto="organization"),
            row(field("requirement", "Looking for", "select", [
                    "Office space", "Space for a GCC", "Retail or showroom space", "Commercial property to buy"],
                    extra=" data-subject-field"),
                field("location", "Preferred area", "select", [
                    "Anywhere in Hyderabad", "Financial District", "Nanakramguda", "Gachibowli", "HITEC City",
                    "Madhapur", "Kokapet", "Neopolis", "Jubilee Hills"])),
            row(field("size", "Size or seats", placeholder="e.g. 20,000 sq ft or 100 seats"),
                field("budget", "Budget", placeholder="Per sq ft or total")),
            field("movein", "Move in by", placeholder="Month and year"),
        ], "Fit-out, parking, power backup, anything that matters to you…", submit="Send brief"))


PAGES = {
    "retail": dict(
        file="retail.html",
        title="Residential: Apartments & Retail Space | Jameenx",
        desc="Flats and retail space in Hyderabad from Jameenx, including Aparna Cyberzone in Nallagandla. Call or send an enquiry to arrange a visit.",
        crumb="Residential",
        h1="Apartments &amp;<br><em>retail space</em>",
        lede="Flats to buy or rent, and retail floors for brands. Not everything we have is listed here, so tell us what you're after.",
        hero_img=("1515263487990-61b07816b324", "Modern apartment building with white and black balconies against a pale sky"),
        enquire_label="Send an enquiry",
        noun=("listing", "listings"),
        filters=[("all", "All"), ("2bhk", "Apartments"), ("retailspace", "Retail space")],
        cta_h2="Looking for <em>something else?</em>",
        cta_p="Tell us the area, size and budget, and when you need it. We'll send what we have, including places we don't advertise.",
        brief_href="index.html?interest=retail#contact",
        other=("commercial.html", "See commercial space"),
        note="Call or enquire for full details and a site visit.",
        listings=[
            ("Aparna Cyberzone", "2.5 BHK apartment", "Nallagandla, Hyderabad", ["Gated community", "Done-up interiors", "Rented at ₹45,000/month", "3.38% gross yield"], "sale", "2bhk",
             "local:https://raw.githubusercontent.com/Fazer1010/JameenX/main/POC/assets/img/aparna-cyberzone.jpg", "Aparna Cyberzone apartment towers behind the community's entrance gate",
             dict(price="₹1.60 Crore", width=1049, height=747,
                  calc="invest.html?cost=16000000&amp;rent=45000#calculator",
                  desc="Already let at ₹45,000 a month, which comes to ₹5.40 lakh a year. Buy it to live in or to keep the rent coming in. Brokerage applicable.")),
            ("Luxury Retail Space, Gachibowli", "Premium retail space", "Gachibowli, Hyderabad", ["30,000 sq ft", "On the main road", "New building"], "lease", "retailspace",
             "local:https://raw.githubusercontent.com/Fazer1010/JameenX/main/POC/assets/img/gachibowli-tower.jpg", "Night rendering of a glass office tower with landscaped terraces, Gachibowli",
             dict(width=940, height=1600, pos="center 38%", interest="commercial",
                  desc="A whole retail floor on the main road, in a new commercial building in Gachibowli. Room for a flagship store, a luxury fashion label, a car showroom, a furniture and décor floor or a department store.")),
        ],
    ),
    "commercial": dict(
        file="commercial.html",
        title="Commercial: Offices & Shops | Jameenx",
        desc="Office space in Hyderabad from Jameenx: 15,000 to 45,000 sq ft in Gachibowli, available now. Call or send your brief to arrange a visit.",
        crumb="Commercial",
        h1="Offices <em>&amp; shops</em>",
        lede="Office floors, shops and showrooms to lease or buy, and rented-out buildings for investors.",
        hero_img=("1449157291145-7efd050a4d0e", "Looking up at glass skyscrapers disappearing into low cloud"),
        enquire_label="Send your brief",
        hero_href="#brief",
        noun=("space", "spaces"),
        filters=[],
        cta_h2="Need a different <em>size?</em>",
        note="Call or enquire for full details and a site visit.",
        cta_p="Tell us the size and area you need, or the yield you want. We'll send what fits, including spaces we don't advertise.",
        brief_href="#brief",
        other=("retail.html", "See apartments &amp; retail space"),
        listings=[
            ("Corporate Office Space, Gachibowli", "Corporate office", "Gachibowli, Hyderabad", ["15,000–45,000 sq ft", "Warm shell", "Immediate possession", "IT corridor"], "lease", "office",
             "local:https://raw.githubusercontent.com/Fazer1010/JameenX/main/POC/assets/img/gachibowli-tower.jpg", "Night rendering of a glass office tower with landscaped terraces, Gachibowli",
             dict(width=940, height=1600, pos="center 38%",
                  desc="Floors from 15,000 to 45,000 sq ft in Gachibowli, handed over as warm shell and free to move into now. Suits a GCC, an MNC or an IT company that needs room to grow.")),
        ],
        after=commercial_brief,
    ),
}

DEAL = {"sale": ("For sale", "badge"), "rent": ("For rent", "badge badge-alt"), "lease": ("For lease", "badge badge-alt")}


def card(side, item):
    name, kind_label, loc, specs, deal, kind, img, alt = item[:8]
    extra = item[8] if len(item) > 8 else {}
    deal_label, badge = DEAL[deal]
    price = extra.get("price") or ("Price on request" if deal == "sale" else ("Rent on request" if deal == "rent" else "Lease on request"))
    src = img[6:] if img.startswith("local:") else IMG.format(id=img, w=900)
    w, h = extra.get("width", 900), extra.get("height", 600)
    desc = (NL + '              <p class="listing-desc">' + escape(extra["desc"]) + '</p>') if extra.get("desc") else ""
    calc = f'<a class="link-arrow" href="{extra["calc"]}">Run the numbers</a>' if extra.get("calc") else ""
    call = f'<a class="link-arrow link-call" href="{PHONE_HREF}" aria-label="Call Jameenx about {escape(name)}">Call</a>' if extra else ""
    href = f"index.html?enquire={quote(name)}&amp;interest={extra.get('interest', side)}#contact"
    pos = f' style="object-position: {extra["pos"]}"' if extra.get("pos") else ""
    spec_items = "".join(f"<li>{escape(s)}</li>" for s in specs)
    return f'''          <article class="listing{' listing-featured' if extra else ''}" data-kind="{kind}">
            <div class="listing-media">
              <img src="{src}" alt="{escape(alt)}" loading="lazy" width="{w}" height="{h}"{pos}>
              <span class="{badge}">{deal_label}</span>
            </div>
            <div class="listing-body">
              <h3 class="listing-title">{escape(name)}</h3>
              <p class="listing-meta"><span class="listing-type">{escape(kind_label)}</span> · {escape(loc)}</p>
              <ul class="specs" aria-label="Key facts">{spec_items}</ul>{desc}
              <div class="listing-foot">
                <p class="price">{price}</p>
                <span class="listing-links">{calc}{call}<a class="link-arrow" href="{href}" aria-label="Enquire about {escape(name)}">Enquire</a></span>
              </div>
            </div>
          </article>'''


def listing_page(side, p):
    filters = "\n            ".join(
        f'<button type="button" data-filter-btn="{k}" aria-pressed="{"true" if k == "all" else "false"}">{label}</button>'
        for k, label in p["filters"]
    )
    cards = "\n\n".join(card(side, it) for it in p["listings"])
    n = len(p["listings"])
    filter_html = ('          <div class="filter" role="group" aria-label="Filter listings">' + NL + '            ' + filters + NL + '          </div>') if len(p["filters"]) > 1 else ""
    hero_id, hero_alt = p["hero_img"]
    hero_href = p.get("hero_href", f"index.html?interest={side}#contact")
    after = (NL + NL + p["after"]()) if p.get("after") else ""
    main = f'''    <div class="page-hero">
      <div class="page-hero-inner">
        <img src="{IMG.format(id=hero_id, w=2000)}" alt="{escape(hero_alt)}" width="2000" height="1333" fetchpriority="high">
        <div class="page-hero-copy">
          <nav class="crumbs" aria-label="Breadcrumb"><a href="index.html">Home</a><span aria-hidden="true">/</span><span aria-current="page">{p["crumb"]}</span></nav>
          <h1 class="page-title">{p["h1"]}</h1>
          <p class="page-lede">{escape(p["lede"])}</p>
          <div class="page-hero-actions">
            <a class="btn btn-light" href="{hero_href}">{p["enquire_label"]}</a>
          </div>
        </div>
      </div>
    </div>

    <!-- ============================================================ -->
    <!-- Listings: only real, owner-supplied properties.               -->
    <!-- A card's data-kind holds one or more filter keys.             -->
    <!-- ============================================================ -->
    <section class="listings" aria-labelledby="listings-title">
      <div class="container">
        <div class="listings-head">
          <div>
            <h2 class="visually-hidden" id="listings-title">All listings</h2>
            <p class="listings-count" data-listing-count aria-live="polite">{n} {p["noun"][0] if n == 1 else p["noun"][1]}</p>
            <p class="listings-note">{escape(p["note"])}</p>
          </div>
{filter_html}
        </div>

        <div class="listing-grid" data-listings data-noun-one="{p["noun"][0]}" data-noun-many="{p["noun"][1]}">
{cards}
        </div>
        <p class="listing-empty" data-listing-empty hidden>Nothing in this category right now. Call us: some {p["noun"][1]} are only offered privately.</p>

        <div class="cta-band">
          <div>
            <h2>{p["cta_h2"]}</h2>
            <p>{escape(p["cta_p"])}</p>
          </div>
          <div class="cta-band-actions">
            <a class="btn btn-light" href="{p["brief_href"]}">Share your brief</a>
            <a class="btn btn-ghost" href="{PHONE_HREF}">Call {PHONE_TEXT}</a>
            <a class="btn btn-ghost" href="{p["other"][0]}">{p["other"][1]}</a>
          </div>
        </div>
      </div>
    </section>{after}'''
    return shell(title=p["title"], desc=p["desc"], current=side, main=main,
                 body_class="page-commercial" if side == "commercial" else "")


# ---------------------------------------------------------------------------
# NRI & investments (invest.html)
# ---------------------------------------------------------------------------
def calc_field(name, label, value="", hint=False, placeholder=None, mn="0", mx=None, step="any"):
    v = f' value="{value}"' if value != "" else ""
    ph = f' placeholder="{placeholder}"' if placeholder else ""
    m = f' max="{mx}"' if mx is not None else ""
    h = f'<small class="field-hint" data-hint="{name}" aria-live="polite"></small>' if hint else ""
    return f'<label class="field"><span>{label}</span><input type="number" name="{name}" inputmode="decimal" min="{mn}"{m} step="{step}"{v}{ph}>{h}</label>'


def invest_page():
    cards = text_cards([
        ("Find", "Pre-leased offices, retail floors and flats that already have a tenant. Some of them never reach the portals.", ("commercial.html", "See what&rsquo;s on our books")),
        ("Check", "The yield after maintenance, tax and empty months. The title and approvals. The lease and the tenant, if there is one.", None),
        ("Look after", "Once it&rsquo;s yours, we can find tenants, collect the rent and get repairs done while you&rsquo;re away.", ("property-care.html", "Property care")),
    ], cols=3)
    steps = steps_section("Buying from <em>abroad</em>", [
        ("Call", "Tell us your budget and what you want from it: rent, growth or a home for later. We&rsquo;ll call at a time that works where you are."),
        ("Shortlist", "We send the places that pass our checks, with the numbers. We walk you round on a video call, or your family can visit with us."),
        ("Buy", "We negotiate, then work with your lawyer and whoever holds your power of attorney on the papers and the registration."),
        ("Look after", "We find a tenant and look after the place, or hand the keys to whoever you choose."),
    ])
    consult = form_section(
        "consult", "Book a <em>call</em>",
        "Tell us where you are and what you&rsquo;re after. We&rsquo;ll call at a time that suits you.",
        mail_form("Jameenx investment call", [
            row(field("country", "Where you live", placeholder="Country or city"),
                field("budget", "Budget", placeholder="In rupees")),
            row(field("objective", "What you want from it", "select", [
                    "Rent coming in", "Long-term growth", "A home for later", "Spreading what I own", "Not sure yet"],
                    extra=" data-subject-field"),
                field("horizon", "How long you&rsquo;d hold it", "select", ["1&ndash;3 years", "3&ndash;5 years", "5+ years", "Not sure yet"])),
            field("call", "Best time to call", placeholder="e.g. weekday evenings, UK time"),
        ], "Areas you like, the kind of property, anything you've already looked at…", submit="Book a call"))
    hero = plain_hero(
        "NRI &amp; investments", "NRI &amp; <em>investments</em>",
        "Whether you live in Hyderabad or abroad, we find property that earns, check the numbers and the papers, and look after it once it&rsquo;s yours.",
        ['<a class="btn btn-light" href="#consult">Book a call</a>',
         '<a class="btn btn-ghost" href="#calculator">Run the numbers</a>'])
    r1 = row(calc_field("cost", "Price (&#8377;)", "16000000", hint=True, mn="1"),
             calc_field("rent", "Monthly rent (&#8377;)", "45000", hint=True))
    r2 = row(calc_field("costs", "Yearly costs (&#8377;)", "", hint=True, placeholder="Maintenance, tax, repairs"),
             calc_field("vacancy", "Empty months a year", "1", mx="12", step="1"))
    r3 = row(calc_field("growth", "Price growth a year (%)", "5", mn="-50", mx="50"),
             calc_field("years", "Years you&rsquo;ll hold it", "5", mn="1", mx="30", step="1"))
    main = f'''{hero}

    <section class="section" aria-labelledby="investors-title">
      <div class="container">
        <div class="section-head">
          <h2 class="section-title" id="investors-title">What we do for <em>investors</em></h2>
          <p class="section-lede">For NRIs and for investors here at home. Same team, same checks.</p>
        </div>
{cards}
      </div>
    </section>

{steps}

    <section class="section calc-section" id="calculator" aria-labelledby="calculator-title">
      <div class="container">
        <div class="section-head">
          <h2 class="section-title" id="calculator-title">Run the <em>numbers</em></h2>
          <p class="section-lede">Filled in with Aparna Cyberzone, our 2.5 BHK in Nallagandla: &#8377;1.60 crore, let at &#8377;45,000 a month. The other figures are guesses for you to change.</p>
        </div>
        <form class="calc" data-yield-calc novalidate>
          <div class="form calc-inputs">
            {r1}
            {r2}
            {r3}
          </div>
          <div class="calc-results" aria-live="polite">
            <dl>
              <div><dt>Gross yield</dt><dd data-out="gross">&mdash;</dd></div>
              <div><dt>Net yield</dt><dd data-out="net">&mdash;</dd></div>
              <div><dt>Rent in hand a year</dt><dd data-out="income">&mdash;</dd></div>
              <div><dt data-out="future-label">Value after 5 years</dt><dd data-out="future">&mdash;</dd></div>
            </dl>
            <p class="calc-note">A rough guide, not a forecast. It leaves out loan interest, income tax, stamp duty and the cost of selling. Prices can fall, and rent can come in lower than you expect.</p>
            <a class="btn btn-light" href="#consult">Talk it through with us</a>
          </div>
        </form>
      </div>
    </section>

{consult}'''
    return shell(
        title="NRI & Investments | Jameenx",
        desc="Property investment in Hyderabad with Jameenx, for NRIs and local investors: pre-leased and rented property, a rental yield calculator, and help after you buy.",
        current="invest", main=main)


# ---------------------------------------------------------------------------
# Property care (property-care.html)
# ---------------------------------------------------------------------------
def plan_card(name, who, items):
    lis = "".join(f"<li>{i}</li>" for i in items)
    return f'''          <article class="plan">
            <h3>{name}</h3>
            <p class="plan-who">{who}</p>
            <ul class="plan-list">{lis}</ul>
            <div class="plan-foot">
              <span class="plan-price">Quote on request</span>
              <a class="link-arrow" href="?plan={quote(name)}#request" aria-label="Ask for a quote for {name}">Ask for a quote</a>
            </div>
          </article>'''


def care_page():
    plans = NL.join([
        plan_card("Care Essential", "For a place that&rsquo;s empty, or let to people you already know.",
                  ["Regular inspections, with photos", "Repairs and maintenance arranged", "One person to call"]),
        plan_card("Care Plus", "For a place you want let out and looked after.",
                  ["Everything in Care Essential", "Finding and checking tenants", "Rent collection and tracking", "Agreement renewals"]),
        plan_card("Portfolio Premium", "For owners with more than one property.",
                  ["Everything in Care Plus", "One relationship manager for all of them", "Reports across the whole portfolio", "Help when you decide to sell"]),
    ])
    hero = plain_hero(
        "Property care", "Property <em>care</em>",
        "For owners who live away, or just don&rsquo;t want the calls. We check on the place, find and manage tenants, collect the rent and get repairs done.",
        ['<a class="btn btn-light" href="#request">Ask for a quote</a>',
         f'<a class="btn btn-ghost" href="{PHONE_HREF}">Call {PHONE_TEXT}</a>'])
    steps = steps_section("How it <em>works</em>", [
        ("Onboard", "We check the ownership papers, agree what you want us to do, and note the condition of the place."),
        ("Inspect", "A full walk-through, recorded with photos, and a list of anything that needs fixing."),
        ("Manage", "Tenants, repairs and bills, handled. Anything over an amount we agree with you waits for your OK."),
        ("Report", "Regular updates with photos, and a record of the rent in and the money spent."),
    ])
    request = form_section(
        "request", "Ask for a <em>quote</em>",
        "Tell us about the property and what you&rsquo;d like done. We&rsquo;ll come back with what we&rsquo;d do and what it costs.",
        mail_form("Jameenx property care", [
            row(field("plan", "Plan", "select", ["Care Essential", "Care Plus", "Portfolio Premium", "Not sure yet"], extra=" data-subject-field"),
                field("category", "Property", "select", ["Apartment", "Villa", "Office or shop", "More than one"])),
            row(field("location", "Where it is", placeholder="Area or community"),
                field("occupancy", "Right now it&rsquo;s", "select", ["Empty", "Let out", "Lived in by me or family", "Under construction"])),
        ], "How often you'd like visits, repairs pending, tenant details…", submit="Ask for a quote"))
    main = f'''{hero}

    <section class="section" aria-labelledby="plans-title">
      <div class="container">
        <div class="section-head">
          <h2 class="section-title" id="plans-title">Pick the help <em>you need</em></h2>
          <p class="section-lede">Every property is different, so we quote once we know what it is and what you want done.</p>
        </div>
        <div class="plan-grid">
{plans}
        </div>
      </div>
    </section>

{steps}

{request}'''
    return shell(
        title="Property Care: Management for Owners | Jameenx",
        desc="Property management in Hyderabad from Jameenx: inspections, tenants, rent collection and repairs for owners who live away. Ask for a quote.",
        current="care", main=main)


# ---------------------------------------------------------------------------
# Insights (insights.html)
# ---------------------------------------------------------------------------
GUIDES = [
    ("neighbourhoods", "Comparing <em>neighbourhoods</em>", '''
            <p>Two flats at the same price can be very different places to live. Before you shortlist an area, check:</p>
            <ul>
              <li>The drive at 9 am on a weekday, not on a Sunday. Traffic changes a commute completely.</li>
              <li>What&rsquo;s built, not what&rsquo;s announced. Count a metro line or a flyover once it&rsquo;s running.</li>
              <li>Water. Ask the people who live there whether the building depends on tankers in summer.</li>
              <li>The full monthly cost: rent or EMI, plus maintenance, parking and power backup.</li>
              <li>The papers. A new project should be registered with Telangana RERA, and the layout should have its approvals.</li>
            </ul>
            <p>Ask us about any area. We&rsquo;ll tell you what we know, including the downsides.</p>
            <a class="link-arrow" href="retail.html">See our residential listings</a>'''),
    ("office-space", "Office space for a <em>100-seat team</em>", '''
            <p>GCCs and growing IT teams ask us this a lot. What decides whether a floor works for you:</p>
            <ul>
              <li>Chargeable area against carpet area. You pay on the first and work in the second, so ask how much of the floor you actually get.</li>
              <li>Layout. Open desks, cabins, meeting rooms and a pantry change how many seats fit far more than the floor size does.</li>
              <li>Handover condition. Bare shell, warm shell or fully fitted decides what you spend on fit-out, and how soon you can move in.</li>
              <li>Power backup, air-conditioning hours, and 24-hour access if your team works across time zones.</li>
              <li>The lock-in period, the rent escalation, and room to expand in the same building.</li>
            </ul>
            <p>Our Gachibowli floors run from 15,000 to 45,000 sq ft, warm shell, ready to move into now.</p>
            <a class="link-arrow" href="commercial.html#brief">Send us your brief</a>'''),
    ("rental-yield", "Working out <em>rental yield</em>", '''
            <p>Gross yield is a year&rsquo;s rent divided by the price. Take Aparna Cyberzone in Nallagandla: &#8377;45,000 a month is &#8377;5.40 lakh a year, and &#8377;5.40 lakh on &#8377;1.60 crore is 3.38%.</p>
            <p>Net yield is what&rsquo;s left after the costs: maintenance, property tax, repairs and the months it sits empty. That&rsquo;s the figure to compare with a fixed deposit or anything else you might put the money into.</p>
            <p>Yield isn&rsquo;t the whole return. The price can rise or fall, and buying and selling both cost money.</p>
            <a class="link-arrow" href="invest.html#calculator">Try the yield calculator</a>'''),
    ("from-abroad", "Looking after a home <em>from abroad</em>", '''
            <p>Most problems with a property you can&rsquo;t visit come from things nobody agreed at the start. Settle these first:</p>
            <ul>
              <li>Who keeps the keys, and who can approve a repair, up to what amount.</li>
              <li>How often someone visits, with photos each time.</li>
              <li>A proper rental agreement, and the tenant verified with the police.</li>
              <li>Tax. A tenant paying rent to an NRI has to deduct tax at source, and the rent usually goes into an NRO account. Have a chartered accountant set this up.</li>
            </ul>
            <p>If you&rsquo;d rather hand all of it over, that&rsquo;s what our property care plans are for.</p>
            <a class="link-arrow" href="property-care.html">See property care</a>'''),
]


def insights_page():
    toc = "".join(f'<li><a href="#{gid}">{t.replace("<em>", "").replace("</em>", "")}</a></li>' for gid, t, _ in GUIDES)
    guides = NL.join(f'''          <article class="guide" id="{gid}" aria-labelledby="{gid}-title">
            <h2 id="{gid}-title">{t}</h2>{body}
          </article>''' for gid, t, body in GUIDES)
    hero = plain_hero(
        "Insights", "Worth <em>knowing</em>",
        "Short answers to the questions clients ask us most, before they buy, lease or let out.",
        ['<a class="btn btn-light" href="index.html#contact">Ask us something else</a>'])
    main = f'''{hero}

    <section class="section" aria-label="Guides">
      <div class="container guide-grid">
        <nav class="guide-toc" aria-label="On this page">
          <p>On this page</p>
          <ol>{toc}</ol>
        </nav>
        <div class="guides">
{guides}
        </div>
      </div>
    </section>'''
    return shell(
        title="Insights: Guides to Hyderabad Property | Jameenx",
        desc="Plain guides from Jameenx: comparing Hyderabad neighbourhoods, choosing office space for a 100-seat team, working out rental yield, and managing a home from abroad.",
        current="insights", main=main)


# ---------------------------------------------------------------------------
# List your property / partners (list-property.html)
# ---------------------------------------------------------------------------
def list_page():
    hero = plain_hero(
        "List your property", "List your <em>property</em>",
        "Selling, renting out or leasing a flat, office or shop in Hyderabad? Tell us about it. We&rsquo;ll see it, tell you what it should fetch, and show it to people who are actually looking.",
        ['<a class="btn btn-light" href="#list">Tell us about it</a>',
         f'<a class="btn btn-ghost" href="{PHONE_HREF}">Call {PHONE_TEXT}</a>'])
    cards = text_cards([
        ("Owners", "Selling or letting your own flat, office or shop. We price it against what&rsquo;s actually sold nearby, and handle the viewings.", None),
        ("Developers &amp; landlords", "Share your inventory or a new project. We bring you buyers and tenants we&rsquo;ve already spoken to.", None),
        ("Brokers", "A client and no property, or a property and no client? Let&rsquo;s work on it together.", None),
        ("Referrals", "Know someone who&rsquo;s buying, selling or leasing in Hyderabad? Introduce them to us.", None),
    ])
    form = form_section(
        "list", "Tell us about <em>it</em>",
        "A few details are enough to start. We&rsquo;ll call you to arrange a visit.",
        mail_form("Jameenx listing", [
            row(field("role", "You are", "select", ["The owner", "Acting for the owner", "A developer or landlord", "A broker", "Referring someone"]),
                field("deal", "You want to", "select", ["Sell", "Rent it out", "Lease it out", "Something else"], extra=" data-subject-field")),
            row(field("category", "Property", "select", ["Apartment", "Villa", "Office", "Shop or showroom", "Land", "Other"]),
                field("location", "Where it is", placeholder="Area or community")),
            row(field("area", "Size", placeholder="e.g. 1,450 sq ft"),
                field("price", "Asking price or rent", placeholder="If you have one in mind")),
        ], "Floor, facing, furnishing, when it's free, anything else…", submit="Send details"))
    main = f'''{hero}

    <section class="section" aria-labelledby="partners-title">
      <div class="container">
        <div class="section-head">
          <h2 class="section-title" id="partners-title">Who we <em>work with</em></h2>
          <p class="section-lede">We agree terms before any work starts, and we check the papers before anything goes on this site.</p>
        </div>
{cards}
      </div>
    </section>

{form}'''
    return shell(
        title="List Your Property | Jameenx",
        desc="Sell, rent out or lease your flat, office or shop in Hyderabad with Jameenx. Owners, developers, brokers and referrals welcome.",
        current="list", main=main)


EXTRA_PAGES = {
    "invest.html": invest_page,
    "property-care.html": care_page,
    "insights.html": insights_page,
    "list-property.html": list_page,
}


if __name__ == "__main__":
    OUT = Path(sys.argv[1])
    for side, p in PAGES.items():
        (OUT / p["file"]).write_text(listing_page(side, p), encoding="utf-8", newline="\n")
        print("wrote", p["file"])
    for name, fn in EXTRA_PAGES.items():
        (OUT / name).write_text(fn(), encoding="utf-8", newline="\n")
        print("wrote", name)
