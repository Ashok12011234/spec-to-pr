Added an 8.5% sales tax line to the invoice.

`taxCents` rounds the tax to the nearest cent with `Math.round`, so the domain
stays in integer cents and the rounding is a decision rather than a float
artifact. `totalCents` is now subtotal + tax. The renderer gains a `tax` row
between the subtotal and the total, and both the unit suite and the browser
suite pin the new figures (tax $143.33, total $1,829.58).
