# 0026. Varsle om full pool først etter 10 sekunder med kø

Status: godtatt

Under nedetiden i databasen så loggen frisk ut fram til det ble stille, fordi en forespørsel som aldri blir ferdig heller aldri blir logget. Derfor sjekker en vakthund poolen hvert 2. sekund. Den varsler bare når alle tilkoblingene er i bruk _og_ forespørsler står i kø, og bare når det har vart i minst 10 sekunder. Den første versjonen varslet ved første treff. Det ga 15 varsler på ett døgn, og hver av dem løste seg på 2 sekunder. At «recovered» bare logges etter et faktisk varsel, er gjort med vilje. Intervallet er `unref`-et, så det aldri holder prosessen i live.

Kode: `packages/db/src/index.ts` (`watchSaturation`, `SATURATION_MIN_MS`)
