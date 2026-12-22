# Oturum

`is-arama/session.json` alanları:

- `cvText`: kişinin verdiği özgeçmiş
- `answers.district`, `side`, `reachableDistricts`, `shifts`, `partTime`, `licenses`, `certificates`, `languages`, `salaryFloor`, `constraints`, `targetHint`
- `side`: `avrupa`, `anadolu` veya `farketmez`
- `factsConfirmed`: kişi okunanları onayladıysa `true`
- `acceptedIds`: kabul edilen iş kimlikleri. Örnek: `depo`, `guvenlik`, `sofor`, `hemsire`, `kasa`, `garson`, `temizlik`, `ofis`, `cagri`, `satis`, `uretim`

`factsConfirmed` doğru değilse veya `acceptedIds` boşsa arama yapılmaz.

Takip durumları: `bakildi`, `kisi-basvurdu`, `donus`, `gorusme`, `sessiz`.
