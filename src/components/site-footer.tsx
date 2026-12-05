import { GitHubIcon } from "@/components/site-header";
import { site } from "@/lib/site";

/** The footer on every page: the name, the hackathon it was built for, and the code on GitHub. */
export function SiteFooter() {
  return (
    <footer className="border-t border-white/10 bg-plum px-4 pt-6 pb-[max(1.5rem,env(safe-area-inset-bottom))] text-sm text-lavender/80 sm:px-6">
      <div className="mx-auto flex max-w-6xl flex-col items-center gap-3 text-center sm:flex-row sm:justify-between sm:text-left">
        <p>
          <span className="font-semibold text-[#faf7ef]">{site.name}</span>
          <span className="px-2" aria-hidden>
            ·
          </span>
          Built for c0mpiled-15: SanFransokyo
        </p>
        <a
          href={site.repo}
          className="flex items-center gap-2 rounded-md px-2 py-1 text-[#faf7ef] hover:bg-white/10 hover:text-white"
        >
          <GitHubIcon className="size-4" />
          GitHub
        </a>
      </div>
    </footer>
  );
}
