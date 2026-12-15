import { Link, useParams } from "react-router";
import { useState } from "react";
import Modal from "../components/Modal";
import TypeFrameDiagram from "../components/TypeFrameDiagram";
import { catalogPresentation } from "../data/catalogPresentation";
import { typeFamilies } from "../data/typeFamilies";

const heights = [{ module: 3, meters: 7.2 }, { module: 4, meters: 9.6 }, { module: 5, meters: 12 }];
const spans = [{ module: 5, meters: 12 }, { module: 6, meters: 14.4 }, { module: 7, meters: 16.8 },
  { module: 8, meters: 19.2 }, { module: 9, meters: 21.6 }, { module: 10, meters: 24 }];
const dimensions = new Intl.NumberFormat("en-US", { maximumFractionDigits: 1 });
const combinations = heights.flatMap(h => spans.map(s => ({ h, s })));
const detail = catalogPresentation.fa.detail;
const typeCode = (span: number, height: number) => `${span}M × ${height}H`;

function RoofIcon({ family = 0 }: { family?: number }) {
  const crossSection = [
    "M5 27V14L24 5 43 14v13",
    "M5 27V15L14.5 6 24 15 33.5 6 43 15v12M24 15v12",
    "M5 27V16L12 8 19 16 31 4 43 16v11M19 16v11",
  ][family];
  return <svg className="roof-icon" viewBox="0 0 48 32" fill="none" aria-hidden="true">
    <path d={crossSection} stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function TypeArrow({ previous = false }: { previous?: boolean }) {
  return <svg className={"type-arrow" + (previous ? " is-previous" : "")} viewBox="0 0 24 24" fill="none" aria-hidden="true" focusable="false">
    <path d="M20 12H5m6-6-6 6 6 6" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/>
  </svg>;
}

function TypeNavigation({ index, onChange, compact = false }: { index: number; onChange: (index: number) => void; compact?: boolean }) {
  const previous = combinations[index - 1], next = combinations[index + 1];
  return <nav className={compact ? "type-nav type-nav--header" : "type-nav type-nav--footer"} aria-label={compact ? "پیمایش تیپ‌ها" : detail.otherTypes}>
    <button type="button" aria-label={detail.previous} disabled={!previous} onClick={() => onChange(index - 1)}>
      <TypeArrow previous/>{!compact && <span>{detail.previous}{previous && <bdi dir="ltr">{typeCode(previous.s.module, previous.h.module)}</bdi>}</span>}
    </button>
    <button type="button" aria-label={detail.next} disabled={!next} onClick={() => onChange(index + 1)}>
      {!compact && <span>{detail.next}{next && <bdi dir="ltr">{typeCode(next.s.module, next.h.module)}</bdi>}</span>}<TypeArrow/>
    </button>
  </nav>;
}

export default function Types() {
  return <section className="section-inner types-overview">
    <h1>تیپ‌بندی</h1>
    <div className="type-family-grid">{typeFamilies.map((family, index) =>
      <Link className="type-family" to={"/types/" + family.slug} key={family.slug}>
        <RoofIcon family={index}/><h2>{family.title}</h2><strong className="type-family-link">مشاهده اطلاعات <TypeArrow/></strong>
      </Link>,
    )}</div>
  </section>;
}

export function TypeDetail() {
  const { slug } = useParams();
  const [selected, setSelected] = useState<{h: typeof heights[number]; s: typeof spans[number]} | null>(null);
  const selectedIndex = selected ? combinations.findIndex(({h,s}) => h.module === selected.h.module && s.module === selected.s.module) : -1;
  const selectIndex = (index: number) => { if (combinations[index]) setSelected(combinations[index]); };
  const family = typeFamilies.find(type => type.slug === slug);
  if (!family) return <section className="section-inner types-overview"><h1>تیپ پیدا نشد.</h1><Link to="/types">بازگشت به تیپ‌بندی‌ها</Link></section>;
  const isReference = family !== typeFamilies[0];
  return <div className="catalog-home type-detail">
    <section className="section-inner types-overview" aria-labelledby="type-family-title">
      <div className="type-detail-heading">
        <h1 id="type-family-title">{family.title}</h1>
        <Link className="outline-button type-back-link" to="/types">بازگشت به تیپ‌بندی‌ها <TypeArrow previous/></Link>
      </div>
      {isReference && <p className="type-table-note">این جدول، مرجع کاتالوگ سوله تک‌دهانه است. ابعاد تیپ‌بندی دودهانه پس از تأیید منتشر می‌شود.</p>}
      <p className="type-table-hint">برای دیدن همه دهانه‌ها، جدول را افقی پیمایش کنید.</p>
      <div className="table-wrap" tabIndex={0} role="region" aria-label="جدول 18 ترکیب ارتفاع و دهانه">
        <table className="types-table">
          <thead><tr><th scope="col" className="row-corner">ارتفاع زیر سقف<br/><small>دهانه خالص</small></th>
            {spans.map(s => <th key={s.module} scope="col"><bdi className="latin-token">{s.module}M</bdi><small>{dimensions.format(s.meters)} متر</small></th>)}
          </tr></thead>
          <tbody>{heights.map(h => <tr key={h.module}>
            <th scope="row"><bdi className="latin-token">{h.module}H</bdi><small>{dimensions.format(h.meters)} متر</small></th>
            {spans.map(s => <td key={s.module}><button type="button" className="type-cell" onClick={() => setSelected({h, s})}>
              <RoofIcon/><strong dir="ltr">{typeCode(s.module, h.module)}</strong><span aria-hidden="true">↖</span>
            </button></td>)}
          </tr>)}</tbody>
        </table>
      </div>
    </section>
    {selected && <Modal title={<span aria-live="polite">تیپ <bdi dir="ltr">{typeCode(selected.s.module, selected.h.module)}</bdi></span>}
      onClose={() => setSelected(null)} className="type-matrix-dialog"
      headerActions={<TypeNavigation index={selectedIndex} onChange={selectIndex} compact/>}>
      <div className="matrix-detail-copy">
        <span className="eyebrow matrix-index" dir="ltr">AIPS / {String(selectedIndex + 1).padStart(2, "0")}</span>
        <p>{detail.typeDescription.replace("{height}", dimensions.format(selected.h.meters)).replace("{span}", dimensions.format(selected.s.meters))}</p>
        {isReference && <p className="type-reference-note">ابعاد مرجع سوله تک‌دهانه در کاتالوگ آپتوس؛ ابعاد تیپ‌بندی دودهانه پس از تأیید منتشر می‌شود.</p>}
      </div>
      <div className="detail-visual matrix-drawing">
        <div className="drawing-header"><span>{detail.frame}</span><bdi dir="ltr">AIPS / {selected.h.module}H-{selected.s.module}M</bdi></div>
        <TypeFrameDiagram height={selected.h} span={selected.s}/>
        <div className="drawing-foot">{detail.drawingNote}</div>
      </div>
      <dl className="matrix-dimensions">
        <div><dt>دهانه خالص</dt><dd><bdi dir="ltr">{dimensions.format(selected.s.meters)}</bdi> متر</dd></div>
        <div><dt>ارتفاع زیر سقف</dt><dd><bdi dir="ltr">{dimensions.format(selected.h.meters)}</bdi> متر</dd></div>
      </dl>
      <div className="matrix-detail-notes">
        <h3>{detail.notes}</h3>
        <p>{detail.p1.split("{spanCode}")[0]}<bdi dir="ltr">{selected.s.module}M</bdi>{detail.p1.split("{spanCode}")[1].split("{heightCode}")[0]}<bdi dir="ltr">{selected.h.module}H</bdi>{detail.p1.split("{heightCode}")[1]}</p>
        <p>{detail.p2}</p>
      </div>
      <TypeNavigation index={selectedIndex} onChange={selectIndex}/>
    </Modal>}
  </div>;
}
