import { LegalDocumentType } from "../types";

export type LegalSection = {
  title: string;
  body: string[];
};

export type LegalDocument = {
  title: string;
  subtitle: string;
  version: string;
  sections: LegalSection[];
};

export const legalDocuments: Record<LegalDocumentType, LegalDocument> = {
  terms: {
    title: "Podmienky pre používateľov a kupujúcich",
    subtitle: "BidWave je live marketplace platforma pre zberateľské predmety a ďalší povolený fyzický tovar.",
    version: "v1.0 draft",
    sections: [
      {
        title: "1. Prevádzkovateľ",
        body: [
          "Prevádzkovateľom aplikácie BidWave je [doplniť obchodné meno, IČO, sídlo, zápis v registri a kontaktnú adresu]. Pre všeobecnú podporu a komunikáciu je možné kontaktovať BidWave na e-maili bidwave.marketplace@gmail.com.",
          "Tieto podmienky upravujú používanie aplikácie, vytváranie účtu, buyer flow a používanie marketplace funkcií pre live aukcie a buy-now predaj."
        ]
      },
      {
        title: "2. Úloha platformy",
        body: [
          "BidWave poskytuje technickú platformu medzi predajcom a kupujúcim. Pokiaľ nie je výslovne uvedené inak, BidWave nie je predávajúcim tovaru a nie je zmluvnou stranou kúpnej zmluvy na konkrétnu položku.",
          "Predávajúcim je konkrétny seller uvedený pri ponuke. BidWave zodpovedá za vlastnú platformovú službu, nie za splnenie zmluvy predajcom, pokiaľ neporuší vlastné povinnosti."
        ]
      },
      {
        title: "3. Účet a používanie aplikácie",
        body: [
          "Používateľ vytvára účet pomocou e-mailu a hesla alebo podporovaného third-party prihlásenia. Používateľ je povinný uvádzať pravdivé údaje a chrániť svoj účet.",
          "Username v aplikácii slúži ako verejne zobrazované meno účtu alebo seller name. BidWave môže obmedziť frekvenciu jeho zmien a môže zakázať zavádzajúce, vulgárne alebo kolidujúce názvy."
        ]
      },
      {
        title: "4. Bid readiness a buyer údaje",
        body: [
          "Samotné vytvorenie účtu nevyžaduje kompletné buyer údaje. Údaje ako celé meno, dátum narodenia, telefón, adresa a ďalšie údaje potrebné pre bidding alebo nákup sa dopĺňajú až v sekcii Bid readiness.",
          "Bez dokončeného Bid readiness nemusí byť možné prihadzovať, vyhrať aukciu alebo dokončiť nákup."
        ]
      },
      {
        title: "5. Aukcie, buy-now a vznik zmluvy",
        body: [
          "Prihodenie v aukcii je záväzné. Kupujúci prihodením potvrdzuje vôľu kúpiť tovar za aktuálnych pravidiel danej aukcie.",
          "Kúpna zmluva vzniká medzi predajcom a kupujúcim po úspešnom ukončení aukcie alebo potvrdení buy-now nákupu podľa flow v aplikácii."
        ]
      },
      {
        title: "6. Trader a Non-Trader",
        body: [
          "Pri ponuke má byť zrejmé, či predajca koná ako Trader alebo Non-Trader. Pri Trader predajcoch môže mať spotrebiteľ zákonné práva vrátane pravidiel zmlúv na diaľku, reklamácií a v určitých prípadoch aj práva na odstúpenie.",
          "Pri Non-Trader predajcoch sa niektoré spotrebiteľské práva nemusia uplatniť v rovnakom rozsahu. Kupujúci musí túto informáciu vidieť ešte pred potvrdením nákupu."
        ]
      },
      {
        title: "7. Platby, doprava a spory",
        body: [
          "Cenu tovaru určuje výsledok aukcie alebo buy-now cena. Doprava, dodanie, vady a reklamácie rieši primárne predajca, ak právne predpisy alebo flow platformy neurčujú inak.",
          "Ak je v aplikácii aktivované platobné riešenie cez externého poskytovateľa platieb, spracovanie platieb a prípadné zadržanie alebo uvoľnenie peňazí prebieha cez tohto poskytovateľa."
        ]
      },
      {
        title: "8. Zakázaný obsah a bezpečnosť platformy",
        body: [
          "Je zakázané ponúkať falzifikáty, kradnutý tovar, nebezpečné výrobky alebo obsah porušujúci práva tretích strán.",
          "BidWave môže odstraňovať ponuky, obmedziť účet alebo zablokovať používateľa pri dôvodnom podozrení na podvod, falzifikát, zneužitie aukcie alebo porušovanie pravidiel."
        ]
      },
      {
        title: "9. Riešenie sporov a zmeny podmienok",
        body: [
          "BidWave môže prevádzkovať interný dispute alebo notice-and-action proces, ale negarantuje automatické rozhodnutie v prospech ktorejkoľvek strany.",
          "Podmienky môže BidWave meniť. O podstatných zmenách bude používateľ informovaný v aplikácii alebo iným primeraným spôsobom."
        ]
      }
    ]
  },
  sellerTerms: {
    title: "Podmienky pre predajcov",
    subtitle: "Seller podmienky platia pre používateľov, ktorí cez BidWave ponúkajú tovar na predaj.",
    version: "v1.0 draft",
    sections: [
      {
        title: "1. Status predajcu",
        body: [
          "Predajca je povinný pri onboardingu pravdivo označiť, či koná ako Trader alebo Non-Trader.",
          "Ak predajca uvedie nepravdivý status, BidWave môže účet obmedziť, pozastaviť ponuky alebo zadržať výplaty, pokiaľ budú payouty v aplikácii aktivované."
        ]
      },
      {
        title: "2. Povolený tovar",
        body: [
          "BidWave je určený najmä pre zberateľské predmety, trading cards, sealed product, sneakers, vintage fashion a ďalší povolený fyzický tovar zobrazený v aplikácii.",
          "Predajca nesmie ponúkať falzifikáty, kradnutý tovar, nebezpečné výrobky, zakázaný tovar ani obsah porušujúci práva tretích strán."
        ]
      },
      {
        title: "3. Poplatok platformy",
        body: [
          "Za úspešný predaj cez BidWave sa účtuje platformový poplatok vo výške 8 % z konečnej predajnej ceny tovaru bez ceny dopravy, minimálne však 10 Kč za jednu úspešne predanú položku.",
          "Ak právne predpisy vyžadujú uplatnenie DPH na platformový poplatok, k tomuto poplatku môže byť pripočítaná príslušná DPH. Konkrétny daňový režim závisí od štátu registrácie prevádzkovateľa a statusu predajcu."
        ]
      },
      {
        title: "4. Výplaty a zadržanie výnosov",
        body: [
          "Ak BidWave aktivuje marketplace platby cez PSP, výplaty predajcom budú prebiehať podľa pravidiel tohto poskytovateľa a interných risk pravidiel platformy.",
          "BidWave môže dočasne zadržať alebo odložiť výplatu pri podozrení na podvod, falzifikát, chargeback, porušenie pravidiel alebo pri nesplnení požadovaného overenia."
        ]
      },
      {
        title: "5. Povinnosti pri ponuke",
        body: [
          "Predajca musí pravdivo uvádzať stav tovaru, vady, príslušenstvo a všetky dôležité informácie, ktoré môžu ovplyvniť rozhodovanie kupujúceho.",
          "Pri Trader predajcoch je predajca zodpovedný aj za splnenie spotrebiteľských informačných povinností, reklamácií a pravidiel odstúpenia, ak sa uplatnia."
        ]
      },
      {
        title: "6. Sankcie a compliance",
        body: [
          "BidWave môže odstrániť ponuku, pozastaviť účet, odmietnuť payout alebo požadovať doplnenie dokladov pri porušení pravidiel platformy, pri notice-and-action reporte alebo pri compliance kontrole.",
          "Predajca je zodpovedný za svoje daňové, účtovné a zákonné povinnosti vrátane tých, ktoré môžu vzniknúť pri DAC7, KYC/KYB alebo spotrebiteľskom predaji."
        ]
      }
    ]
  },
  privacy: {
    title: "Zásady ochrany osobných údajov",
    subtitle: "Tento dokument vysvetľuje, aké údaje BidWave spracúva a na aký účel.",
    version: "v1.0 draft",
    sections: [
      {
        title: "1. Správca údajov",
        body: [
          "Správcom osobných údajov je [doplniť obchodné meno, sídlo a IČO]. Otázky k ochrane osobných údajov je možné posielať na bidwave.marketplace@gmail.com.",
          "Ak bude ustanovená zodpovedná osoba, jej kontaktné údaje budú zverejnené v tejto sekcii."
        ]
      },
      {
        title: "2. Aké údaje zbierame",
        body: [
          "Pri účte spracúvame najmä e-mail, spôsob prihlásenia, username, jazyk a technické identifikátory potrebné pre bezpečnosť a fungovanie aplikácie.",
          "Pri buyer flow v sekcii Bid readiness spracúvame celé meno, dátum narodenia, telefón, adresu, mesto, PSČ a krajinu. Tieto údaje sa dopĺňajú až vtedy, keď chce používateľ bidovať alebo nakupovať."
        ]
      },
      {
        title: "3. Marketplace a transakčné údaje",
        body: [
          "BidWave môže spracúvať históriu bidov, objednávok, seller a buyer identifikátorov, dispute komunikáciu a prevádzkové logy súvisiace s live aukciami a fulfillment flow.",
          "Platobné karty alebo plné KYC dokumenty by mal spracúvať primárne externý poskytovateľ platieb alebo overenia, nie priamo BidWave, ak to architektúra platformy umožní."
        ]
      },
      {
        title: "4. Účely a právne základy",
        body: [
          "Údaje spracúvame najmä na plnenie zmluvy, prevádzku účtu, bidding flow, plnenie objednávok, bezpečnosť platformy, prevenciu podvodov a plnenie zákonných povinností.",
          "Právnym základom môže byť plnenie zmluvy, právna povinnosť, oprávnený záujem alebo súhlas, ak ide o skutočne dobrovoľnú funkcionalitu."
        ]
      },
      {
        title: "5. Príjemcovia údajov",
        body: [
          "Údaje môžu byť sprístupnené cloud poskytovateľom, poskytovateľom autentifikácie, platobným partnerom, support nástrojom, právnym alebo daňovým poradcom a orgánom verejnej moci, ak to vyžaduje zákon.",
          "Pri marketplace transakcii sa časť údajov zdieľa medzi buyerom a sellerom v rozsahu potrebnom na doručenie, komunikáciu a splnenie zmluvy."
        ]
      },
      {
        title: "6. Retencia a práva dotknutých osôb",
        body: [
          "Účet uchovávame počas trvania účtu a primeranú dobu po jeho ukončení, ak je to potrebné pre riešenie sporov, bezpečnosť alebo zákonné povinnosti.",
          "Používateľ má právo na prístup, opravu, výmaz, obmedzenie, prenositeľnosť, namietanie a podanie sťažnosti príslušnému dozornému orgánu."
        ]
      }
    ]
  }
};
