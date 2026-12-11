# Scripture text data attribution

The Book of Mormon 1920 edition chapter JSON files are fetched from the
[Book of Mormon Editions Project](https://github.com/jonnyjackson26/bom-editions),
which credits the [BYU OpenScripture project](https://github.com/BYU-ODH/OpenScripture)
as the source for its historical-edition data.

The upstream project stores chapter JSON under
`public/data/en/1920/<book-slug>/<chapter>.json`. This app requests those files
from the upstream raw GitHub host at runtime rather than copying the full dataset.

The King James Version text is loaded from bible-api.com. Verify each upstream
provider's current terms and availability before production deployment.
