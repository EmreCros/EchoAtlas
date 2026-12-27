# EchoAtlas

**Can genre and instrument tags help us find tracks with a similar mood?**

EchoAtlas is an offline music recommendation experiment with a Turkish interface. Search 10,516 tracks from 1,055 artists, explore five recommendations at a time and see the tags that connect them. The demo uses metadata only and has no audio playback.

![EchoAtlas recommending five tracks for Esperanza](preview.png)

## Try it locally · Dene

[Download the ZIP](https://github.com/EmreCros/EchoAtlas/archive/refs/heads/main.zip), extract it and open `index.html` in a browser. Start with **Esperanza**, switch between **Dengeli** (balanced) and **Enstrüman** (instrument), then select a recommendation to use it as the next query.

Klasörü indirip `index.html` dosyasını tarayıcıda aç. Kurulum, API anahtarı veya internet bağlantısı gerekmez.

1. İlk parça **Esperanza**. Dengeli modda ilk sıradaki **Coffee break** ile ortak etiketlerini incele.
2. **Enstrüman** seçeneğine geç. İlk beşte hangi parçalar değişti? Bir parçanın enstrümanları aynı olsa bile türü farklı olabilir.
3. Bir öneriye tıklayarak onu başlangıç parçası yap. **Önceki parçaya dön** seçeneğiyle karşılaştırmaya devam et.

Arama yalnızca bu seçkideki parça ve sanatçı adlarını kapsar. Yüzde, seçtiğin önceliğe göre hesaplanan etiket benzerliğidir. Kişisel beğeni olasılığını ölçmez.

## How ranking works

- `prepare.py` joins two MTG-Jamendo tables by track ID. Of 55,609 tracks, 10,516 have names and all three categories of tags. This favors richly annotated tracks.
- `model.js` builds a separate vector for genre, instrument and mood/theme. Each present tag receives weight `1 + ln((N + 1) / (tag_frequency + 1))`. Vectors are normalized to unit length. An inverted index limits comparisons to tracks sharing a tag.
- The final score is a weighted mean of three cosine similarities. Each category has equal weight by default. Selecting a priority gives it 60% and the others 20% each.
- Results exclude the original artist, keep one track per other artist and break ties by ascending track ID.

## Experiment

Hide the mood/theme category from ranking. For each of 500 distinct tracks sampled with seed 42, count a match if a recommendation shares at least one hidden tag. All methods use the same queries and artist exclusions. Hit@5 counts queries with at least one match. Precision@5 counts matches across all five positions.

| Method | Queries with a match in the top 5 | Matching recommendations out of 2,500 |
| --- | ---: | ---: |
| Random | 158 / 500 (31.6%) | 188 (7.52%) |
| Genre only | 207 / 500 (41.4%) | 324 (12.96%) |
| Equal genre and instrument weights | 238 / 500 (47.6%) | 453 (18.12%) |
| Double genre weight | 239 / 500 (47.8%) | 439 (17.56%) |
| Double instrument weight | 241 / 500 (48.2%) | 455 (18.20%) |

### Does the winning setting generalize?

Double instrument weight led by just three queries on the first sample. A second sample used 500 different query tracks from the same catalogue, with no overlap in query IDs. Artists and recommendation candidates can overlap across samples.

| Method | Holdout Hit@5 | Holdout Precision@5 |
| --- | ---: | ---: |
| Random | 138 / 500 (27.6%) | 175 / 2,500 (7.00%) |
| Genre only | 218 / 500 (43.6%) | 371 / 2,500 (14.84%) |
| Equal weights | 242 / 500 (48.4%) | 463 / 2,500 (18.52%) |
| Double instrument weight | 233 / 500 (46.6%) | 449 / 2,500 (17.96%) |

The small lead reversed. These results provide little reason to favor double instrument weight over equal weights.

Adding instruments helped on this sample. The experiment measures agreement with uploader tags, which can be incomplete and include themes. It cannot tell us whether a listener will enjoy a recommendation. The interactive demo uses all three categories, so the scores above apply only to the experiment.

## Reproduce

Run from this directory with Node.js 20+ using the bundled catalogue. No npm packages are required.

```sh
node model.test.js
node evaluate.js
```

Optional rebuild with Python 3.10+ and `python prepare.py`. Missing TSV files are downloaded to the ignored `raw/` directory from the upstream repository. Rebuilding against a later dataset version may change results.

## Bir sonraki deney

Enstrüman ağırlığını ikiye katlamak ilk örneklemde üç ek eşleşme sağladı. İkinci örneklemde ise eşit ağırlık dokuz sorguda daha başarılıydı. Sıradaki soru, sık görülen türlerin bu sonucu ne kadar etkilediği. Tür başına eşit sayıda parça seçerek deneyi tekrarlayabiliriz.

## Data and attribution

Adapted from the [MTG-Jamendo dataset](https://github.com/MTG/mtg-jamendo-dataset#license), © 2019–2023 Music Technology Group. D. Bogdanov, M. Won, P. Tovstogan, A. Porter and X. Serra (2019), [The MTG-Jamendo Dataset for Automatic Music Tagging](https://hdl.handle.net/10230/42015).

The filtered, joined and reformatted metadata in `catalog.js` is shared under [CC BY-NC-SA 4.0](https://creativecommons.org/licenses/by-nc-sa/4.0/). This is a non-commercial learning and research project. Review the upstream usage conditions before reusing the data. No audio or album artwork is included.
