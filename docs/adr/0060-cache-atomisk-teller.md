# 0060. Cache-telleren er atomisk med fast vindu, og tåler gamle verdier

Status: godtatt

Better Auths rate limiter krever to ting av `increment`: atomisk telling, og en utløpstid som settes bare av det første treffet (fast vindu, ikke glidende). I Redis gjøres det med et Lua-skript. En verdi som ikke er et heltall, slettes før `INCR`. Better Auth 1.6 lagret JSON-objekter under de samme nøklene som 1.7 teller på, og vanlig `INCR` ga 500 for den adressen til den gamle verdien gikk ut.

Den interne hjelperen `#live` i in-memory-cachen er synkron med vilje. Et `await` mellom lesing og skriving i `getAndDelete`/`increment` ville latt to kall lese samme verdi. Da kunne samme verifiseringstoken blitt brukt to ganger, eller samme treff i rate limiteren telt som det første.

Kode: `packages/core/src/services/cache/redis.ts` (`INCREMENT_SCRIPT`), `packages/core/src/services/cache/in-memory.ts` (`#live`, `increment`), `packages/core/src/services/cache/base.ts`
