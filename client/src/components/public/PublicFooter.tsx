import { Github, Globe, Linkedin, Mail } from "lucide-react";
import { Link } from "react-router-dom";
import { BrandLogo } from "../common/BrandLogo";

export function PublicFooter() {
  return (
    <footer className="border-t border-[#E2E8F0] bg-white">
      <div className="mx-auto max-w-7xl px-4 py-14 sm:px-6 lg:px-8">
        <div className="grid gap-10 md:grid-cols-2 lg:grid-cols-5">
          <div className="lg:col-span-2">
            <BrandLogo darkText />
            <p className="mt-3 max-w-sm text-sm leading-relaxed text-slate-600">
              Your entire team in one intelligent workspace. Unify projects, tasks, documents,
              conversations, and tenant-isolated AI productivity.
            </p>
            <div className="mt-5 flex items-center gap-3">
              <a
                href="https://github.com"
                target="_blank"
                rel="noreferrer"
                aria-label="GitHub"
                className="rounded-lg border border-[#E2E8F0] p-2 text-slate-500 transition hover:border-indigo-300 hover:text-[#6366F1]"
              >
                <Github className="h-4 w-4" />
              </a>
              <a
                href="https://linkedin.com"
                target="_blank"
                rel="noreferrer"
                aria-label="LinkedIn"
                className="rounded-lg border border-[#E2E8F0] p-2 text-slate-500 transition hover:border-indigo-300 hover:text-[#6366F1]"
              >
                <Linkedin className="h-4 w-4" />
              </a>
              <a
                href="mailto:hello@teammind.dev"
                aria-label="Contact Email"
                className="rounded-lg border border-[#E2E8F0] p-2 text-slate-500 transition hover:border-indigo-300 hover:text-[#6366F1]"
              >
                <Mail className="h-4 w-4" />
              </a>
              <Link
                to="/features"
                aria-label="Platform Overview"
                className="rounded-lg border border-[#E2E8F0] p-2 text-slate-500 transition hover:border-indigo-300 hover:text-[#6366F1]"
              >
                <Globe className="h-4 w-4" />
              </Link>
            </div>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111827]">Product</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/features" className="hover:text-[#6366F1]">
                  Features
                </Link>
              </li>
              <li>
                <Link to="/#benefits" className="hover:text-[#6366F1]">
                  Solutions
                </Link>
              </li>
              <li>
                <Link to="/pricing" className="hover:text-[#6366F1]">
                  Pricing
                </Link>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111827]">
              Resources
            </h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/#how-it-works" className="hover:text-[#6366F1]">
                  Documentation
                </Link>
              </li>
              <li>
                <Link to="/#faq" className="hover:text-[#6366F1]">
                  FAQ
                </Link>
              </li>
              <li>
                <a href="mailto:hello@teammind.dev" className="hover:text-[#6366F1]">
                  Contact
                </a>
              </li>
            </ul>
          </div>

          <div>
            <h3 className="text-xs font-semibold uppercase tracking-wider text-[#111827]">Legal</h3>
            <ul className="mt-3 space-y-2.5 text-sm text-slate-600">
              <li>
                <Link to="/privacy" className="hover:text-[#6366F1]">
                  Privacy Policy
                </Link>
              </li>
              <li>
                <Link to="/terms" className="hover:text-[#6366F1]">
                  Terms of Service
                </Link>
              </li>
            </ul>
          </div>
        </div>

        <div className="mt-12 flex flex-wrap items-center justify-between gap-4 border-t border-[#E2E8F0] pt-6 text-xs text-slate-500">
          <p>© {new Date().getFullYear()} TeamMind Workspace. All rights reserved.</p>
          <p>Multi-tenant architecture powered by MongoDB Atlas & Vector Search.</p>
        </div>
      </div>
    </footer>
  );
}
