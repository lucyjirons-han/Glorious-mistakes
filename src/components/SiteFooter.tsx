import Link from 'next/link';

export function SiteFooter() {
  return (
    <footer className="site-footer">
      <div className="container site-footer__inner">
        <p className="site-footer__tagline">
          Everyone stuffs up. The glorious part is what you do next.
        </p>
        <nav aria-label="Footer">
          <ul className="site-footer__links">
            <li>
              <Link href="/about">About</Link>
            </li>
            <li>
              <Link href="/posters">Poster pack</Link>
            </li>
            <li>
              <Link href="/faq">FAQ</Link>
            </li>
            <li>
              <Link href="/guidelines">Community guidelines</Link>
            </li>
            <li>
              <Link href="/privacy">Privacy</Link>
            </li>
            <li>
              <Link href="/terms">Terms</Link>
            </li>
          </ul>
        </nav>
        <p className="site-footer__note">
          Read and react freely; log in to log your own. Private entries are only ever visible to you.
        </p>
      </div>
    </footer>
  );
}
