# 0129. Varsellenker lagres relative, gjøres absolutte i e-post og forblir relative i push

Status: godtatt

Lenken lagres relativ så nettsiden kan rute internt. En e-postklient har ingen origin, så relative lenker gjør «Se mer»-knappen død; de gjøres absolutte før malen. I push forblir den relativ, fordi appen mapper den til egne ruter, og en absolutt URL ville sendt trykket til nettleseren. Push bærer `notificationId` så et trykk markerer akkurat den raden som lest (null når nettsidekanalen ble hoppet over).

Push legges i kø i stedet for å sendes direkte, fordi noen handlere varsler en hel liste i en løkke. Expo tar 100 meldinger per kall. Android ignorerer lyd uten `channelId`, og appen oppretter `default` ved oppstart. Token med `DeviceNotRegistered` slettes i stedet for å prøves igjen. Avregistrering av enhet er scopet til innlogget bruker, så ingen kan stilne en annens telefon ved å gjette token. Alle tre kanaler er på som standard.

Kode: `apps/api/src/lib/notification/index.ts` (sendNotification, toAbsoluteLink), `apps/api/src/lib/notification/deferred.ts` (toAbsoluteLink), `apps/api/src/lib/notification/push.ts` (deliverPushNotification, EXPO_PUSH_CHUNK_SIZE), `apps/api/src/routes/notification/device.ts`
