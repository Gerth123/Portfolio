import { Routes } from '@angular/router';
import { MainContentComponent } from './main-content/main-content.component';
import { PrivacyPolicyComponent } from './privacy-policy/privacy-policy.component';
import { LegalNoticeComponent } from './legal-notice/legal-notice.component';
import { LocalBusinessComponent } from './local-business/local-business.component';
import { langMatchGuard } from './guards/lang-match.guard';
import { preferredLangGuard } from './guards/preferred-lang.guard';
import { langResolver } from './resolvers/lang.resolver';

export const routes: Routes = [
  // German-only landing page for local businesses. Declared before `:lang` so it wins the match;
  // the English URL (also reached via the language switch) falls back to the English homepage.
  { path: 'de/lokale-betriebe', resolve: { lang: langResolver }, data: { lang: 'de' }, component: LocalBusinessComponent },
  { path: 'en/lokale-betriebe', redirectTo: 'en' },
  { path: 'lokale-betriebe', redirectTo: 'de/lokale-betriebe' },
  {
    path: ':lang',
    canMatch: [langMatchGuard],
    resolve: { lang: langResolver },
    children: [
      { path: '', component: MainContentComponent },
      { path: 'privacy-policy', component: PrivacyPolicyComponent },
      { path: 'legal-notice', component: LegalNoticeComponent },
    ],
  },
  // Un-prefixed URLs (incl. legacy ones from before language-prefixed routing) pick up the visitor's language.
  { path: '', pathMatch: 'full', canActivate: [preferredLangGuard], component: MainContentComponent },
  { path: 'privacy-policy', pathMatch: 'full', canActivate: [preferredLangGuard], component: PrivacyPolicyComponent },
  { path: 'legal-notice', pathMatch: 'full', canActivate: [preferredLangGuard], component: LegalNoticeComponent },
  { path: '**', canActivate: [preferredLangGuard], component: MainContentComponent },
];
