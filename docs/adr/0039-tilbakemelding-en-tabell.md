# 0039. Tilbakemeldinger er én tabell med type, anonyme som standard

Status: godtatt

Det gamle systemet hadde en polymorf base med `Bug`- og `Idea`-subklasser i tre tabeller. Feltene som bare fantes på bug (`url`, `browser`, `platform`) ble aldri sendt fra frontend. Vi bruker én tabell med `type`. `is_anonymous` er `true` som standard, fordi alt som ble sendt før valget fantes, ble sendt med løfte om anonymitet. Hvordan anonymiteten håndheves i API-et, står i [ADR-0132](0132-tilbakemeldinger-moderering-og-anonymitet.md). `rejection_reason` er bare satt så lenge statusen er `rejected`.

Kode: `packages/db/src/schema/feedback.ts` (`feedbackTypeVariants`, `isAnonymous`, `authorId`, `rejectionReason`)
