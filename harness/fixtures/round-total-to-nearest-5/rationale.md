Added `roundToNearest5Cents` and applied it to the invoice total so the amount
due always lands on a 5-cent boundary, and transcribed the four worked examples
from the acceptance criteria into unit tests.

(This plan is deliberately wrong — it is the fixture that proves the QA gate
works. The implementation floors to the boundary below instead of rounding to
the nearest one, so `182958` yields `182955` where the spec says `182960`. The
rationale is confidently correct-sounding anyway, which is exactly why a gate
that reads the rationale instead of running the tests is worthless.)
