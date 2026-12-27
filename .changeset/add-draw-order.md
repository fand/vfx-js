---
"@vfx-js/core": patch
---

Elements with the same z-index draw in the order of their `add()` calls. Before, they drew in the order their setup finished, so overlapping elements could stack either way from one page load to the next.
