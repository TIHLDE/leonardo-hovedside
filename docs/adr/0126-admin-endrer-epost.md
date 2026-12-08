# 0126. Bare `root` kan endre et medlems e-post, og den nye adressen regnes som bekreftet

Status: godtatt

E-postadressen er innloggingen og der passordtilbakestilling sendes, så den som kan endre den kan ta over kontoen. Derfor `root`, ikke `users:manage`. Vanligste grunn er et medlem som har mistet innboksen (utløpt studentadresse). Den nye adressen merkes som bekreftet, ellers ville akkurat den personen blitt stengt ute: passordinnlogging krever bekreftet adresse, og en senere Feide-kobling ville trukket tilbake passordet. Skrivingen går via Better Auths `internalAdapter.updateUser` så hookene kjører og cachede sesjoner får den nye adressen. Sesjoner trekkes ikke tilbake; gamle tilbakestillingslenker utløper av seg selv innen en time.

Kode: `apps/api/src/routes/admin/users/email.ts` (updateUserEmailRoute)
