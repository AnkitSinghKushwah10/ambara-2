import BagLink from './BagLink';
import SearchBox from './SearchBox';

export default function SiteHeader({ announce }: { announce?: string }) {
  return (
    <>
      <div className="announce">{announce || 'Complimentary insured shipping across India · Exchange within 7 days'}</div>
      <header className="top">
        <div className="in">
          <a className="back" href="/">← <span>Back to the shop</span></a>
          <a className="wm" href="/" aria-label="Ambara home"><b>AMBARA</b><small>अम्बर</small></a>
          <div className="right"><SearchBox /><BagLink /></div>
        </div>
      </header>
    </>
  );
}
