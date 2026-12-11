import { Link } from "react-router-dom";
import { ArrowRight } from "lucide-react";
import { useDemo } from "../DemoContext";
import { getCopy, t3 } from "../i18n";

export function ArchitecturePage() {
  const { locale } = useDemo();
  const copy = getCopy(locale);

  const protocolRoles =
    locale === "am"
      ? [
          ["Open Payments", "የተደራጀ የክፍያ ጥያቄ፣ ዋጋ እና ፈቃድ ኤፒአይ", "በሞዴል ተቀርጿል (ማስመሰያ እና የTestnet መገኛ)"],
          ["Payment Pointers", "የነጋዴ እና የደንበኛ የክፍያ አድራሻ ($...)", "ለሁሉም የማሳያ መለያዎች ተተግብሯል"],
          ["Interledger Protocol", "በተገናኙ መረቦች መካከል እሴት ማስተላለፊያ", "በአዳፕተር በይነገጽ ተወክሏል"],
          ["Rafiki", "የOpen Payments አገልጋይ ትግበራ", "ለወደፊት Testnet ግንኙነት አማራጭ ድልድይ"],
          ["UniPay Voice & NLU", "የብዙ ቋንቋ (OM / AM / EN) ድምጽ እና የትዕዛዝ ሞተር", "Web Speech + የተዋቀረ NLU እና የጽሑፍ አማራጭ"],
          ["EthSwitch / Chapa", "ነባር የኢትዮጵያ የክፍያ መሠረተ ልማት", "አብሮ የሚሠራ (ያልተገናኘ / ፈቃድ ይፈልጋል)"],
        ]
      : locale === "om"
        ? [
            ["Open Payments", "API kaffaltii, tilmaamaa fi hayyamaa qindaa'e", "Fakkeessaa + walqunnamtii Testnet filannoo"],
            ["Payment Pointers", "Eenyummaa waaleetii daldalaa fi maamilaa ($...)", "Herrega agarsiisaa hundaaf kennameera"],
            ["Interledger Protocol", "Seera daddabarsa gatii cimdaalee gidduu", "Karaa adaptoota dhiyeessaa bakka buufame"],
            ["Rafiki", "Ijaarsa Open Payments banaa", "Testnet alaa sakatta'uuf qophii"],
            ["UniPay Voice & NLU", "Gargaarsa sagalee fi hubannoo (OM / AM / EN)", "Web Speech + NLU qindaa'aa fi furtuu gurguddaa"],
            ["EthSwitch / Chapa", "Bu'uuraalee kaffaltii biyyaalessaa Itoophiyaa", "Waliin hojjechuuf yaadame (hin hidhamne)"],
          ]
        : [
            ["Open Payments", "Standardized payment, quote, and authorization API", "Modelled in checkout + optional Testnet bridge"],
            ["Payment Pointers", "Reusable wallet identity ($...)", "Assigned to all customer and merchant profiles"],
            ["Interledger Protocol", "Value-transfer protocol across compatible ledgers", "Represented cleanly via provider adapter interface"],
            ["Rafiki", "Open-source Open Payments server implementation", "Optional external Testnet inspection / bridge"],
            ["UniPay Voice & NLU", "Multilingual (OM / AM / EN) speech & structured intents", "Browser Web Speech + server intent classifier + fallback"],
            ["EthSwitch / Chapa", "Existing Ethiopian national switch & gateways", "Complementary layer (not directly connected yet)"],
          ];

  return (
    <div className="page" style={{ maxWidth: 900 }}>
      <div className="kicker">{copy.nav.architecture}</div>
      <h1>{copy.brand.tagline}</h1>
      <p className="lede">{copy.landing.honestNoteBody}</p>

      <div className="grid grid-3" style={{ marginTop: 22 }}>
        <article className="card">
          <h3>{copy.landing.step1Title}</h3>
          <p className="small muted" style={{ margin: 0 }}>
            {copy.landing.step1Desc}
          </p>
        </article>
        <article className="card">
          <h3>{copy.landing.step2Title}</h3>
          <p className="small muted" style={{ margin: 0 }}>
            {copy.landing.step2Desc}
          </p>
        </article>
        <article className="card">
          <h3>{copy.landing.step3Title}</h3>
          <p className="small muted" style={{ margin: 0 }}>
            {copy.landing.step3Desc}
          </p>
        </article>
      </div>

      <section className="card" style={{ marginTop: 20 }}>
        <h3>
          {t3(
            locale,
            "Standards & Implementation Status",
            "ደረጃዎች እና የአሁኑ ትግበራ ሁኔታ",
            "Sadarkaawwanii fi Haala Hojii Irra Oolmaa",
          )}
        </h3>
        <div className="table-wrap" style={{ marginTop: 10 }}>
          <table className="table">
            <thead>
              <tr>
                <th>{t3(locale, "Layer", "ንብርብር", "Baqqaana")}</th>
                <th>{t3(locale, "Role", "ሚና", "Gahee")}</th>
                <th>{t3(locale, "Status in UniPay", "በዩኒፔይ ውስጥ ያለው ሁኔታ", "Haala UniPay Keessaa")}</th>
              </tr>
            </thead>
            <tbody>
              {protocolRoles.map(([name, role, status]) => (
                <tr key={name}>
                  <td>
                    <strong>{name}</strong>
                  </td>
                  <td className="muted small">{role}</td>
                  <td className="small">{status}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      <div className="actions">
        <Link className="btn btn-primary" to="/pay/pr_sample_lunch150">
          {copy.customer.openDemoRequest} <ArrowRight size={15} aria-hidden="true" />
        </Link>
        <Link className="btn" to="/assisted">
          {copy.nav.assisted}
        </Link>
        <Link className="btn" to="/simulator">
          {copy.nav.simulator}
        </Link>
      </div>
    </div>
  );
}
