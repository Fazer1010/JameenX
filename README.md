# JameenX

Website for JameenX, a real estate advisory in Hyderabad.

## Files

```
index.html               the site: one page with hash routes (#/residential/buy, #/property/JX-R-0001, #/contact, ...)
favicon.ico
assets/img/              icons, logos
assets/img/listings/     property photos (<property>-<n>.jpg)
POC/                     an earlier version of the site (3D hero), kept for reference
```

The site's images and icons load from this repository through
`https://raw.githubusercontent.com/Fazer1010/JameenX/main/...`, so `index.html`
works when opened on its own or hosted anywhere.

## Listings

Listings live in the `listings` array inside `index.html`. Each one has an id
(`JX-R-…` residential, `JX-C-…` commercial), a `kind`, an `intent`
(`buy`, `rent`, `offices`, `gcc`, `retail` or `sale`), and its details and
`imgs`. To add a property, upload its photos to `assets/img/listings/` and add
an entry to the array.

Enquiry forms open the visitor's email app with the details filled in.
