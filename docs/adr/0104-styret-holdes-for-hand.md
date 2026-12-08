# 0104. Styret holdes for hånd

Status: erstattet

Styret ble tidligere fylt automatisk når en ledelse endret seg. Det lot hvem som helst som kunne gjøre en gruppe til undergruppe og velge lederen, sette folk inn i styret. Nå legger lederen til og fjerner medlemmer for hånd.

Ordningen med et eget råd for tidligere tillitsvalgte, som meldte folk inn automatisk, er fjernet fra koden.

Kode: `apps/api/src/lib/group/index.ts` (BOARD_GROUP_SLUG, addUserToGroup, updateGroupMemberRole)
