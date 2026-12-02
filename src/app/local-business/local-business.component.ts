import { CommonModule, isPlatformBrowser } from '@angular/common';
import { HttpClient } from '@angular/common/http';
import {
  AfterViewInit,
  Component,
  ElementRef,
  Inject,
  OnDestroy,
  OnInit,
  PLATFORM_ID,
  ViewChild,
  inject,
} from '@angular/core';
import { FormsModule, NgForm } from '@angular/forms';
import { ActivatedRoute, RouterLink } from '@angular/router';
import { SeoService } from '../services/seo.service';
import { buildLocalizedUrl, buildLocalServiceSchema, LOCAL_BUSINESS_PATH } from '../services/structured-data';

const SCHEMA_ID = 'local-service-schema';
const CONTACT_EMAIL = 'kontakt@robin-gerth.de';

export type InquiryTopic = { value: string; label: string };

/** Options for the "Anliegen" select; `?anliegen=<value>` preselects one. */
export const INQUIRY_TOPICS: InquiryTopic[] = [
  { value: 'anzeigen', label: 'Google-Anzeigen' },
  { value: 'website', label: 'Website-Pflege' },
  { value: 'gefunden-werden', label: 'Bei Google gefunden werden' },
  { value: 'automation', label: 'Kleine Helfer / Automation' },
  { value: 'sonstiges', label: 'Etwas anderes' },
];

const DEFAULT_TOPIC = INQUIRY_TOPICS[0].value;

@Component({
  selector: 'app-local-business',
  standalone: true,
  imports: [CommonModule, FormsModule, RouterLink],
  templateUrl: './local-business.component.html',
  styleUrl: './local-business.component.scss',
})
export class LocalBusinessComponent implements OnInit, AfterViewInit, OnDestroy {
  private http = inject(HttpClient);
  private readonly isBrowser: boolean;
  private contactObserver?: IntersectionObserver;

  @ViewChild('contactSection') contactSection?: ElementRef<HTMLElement>;

  readonly contactEmail = CONTACT_EMAIL;
  readonly topics = INQUIRY_TOPICS;
  readonly endPoint = 'https://robin-gerth.de/sendMail.php';

  readonly trades = ['Entrümpelung & Haushaltsauflösung', 'Kfz-Gutachter', 'Wohnmobil- & Fahrzeugankauf'];

  readonly steps = [
    {
      title: 'Kurzes Gespräch',
      text: 'Sie sagen mir, welche Aufträge Sie mehr möchten und in welchem Umkreis. Ich sage Ihnen ehrlich, ob es passt.',
    },
    {
      title: 'Ich richte alles ein',
      text: 'Anzeigen für Ihr Gebiet und eine einfache Seite, auf der Interessenten Ihnen schreiben oder Sie anrufen. Sie schauen drüber und geben frei.',
    },
    {
      title: 'Anfragen kommen bei Ihnen an',
      text: 'Direkt zu Ihnen, per Telefon oder E-Mail. Ich prüfe laufend, was gut läuft, und schicke Ihnen einmal im Monat eine kurze Übersicht.',
    },
  ];

  readonly terms = [
    {
      title: 'Werbebudget zahlen Sie direkt an Google',
      text: 'Mit Ihrer eigenen Zahlungsart. Sie legen eine Obergrenze pro Monat fest, und das Werbekonto gehört Ihnen.',
    },
    {
      title: 'Ich werde nach Ergebnis bezahlt',
      text: 'Pro passender Anfrage oder pro Auftrag. Was als „passend“ zählt, halten wir vorher schriftlich fest, zum Beispiel echte Interessenten aus Ihrem Gebiet und keine Werbeanrufe.',
    },
    {
      title: '30 Tage zum Testen',
      text: 'In den ersten 30 Tagen zahlen Sie mir nichts. Es fällt nur das Werbebudget an Google an.',
    },
    {
      title: 'Monatlich kündbar',
      text: 'Kein langer Vertrag. Wenn es sich für Sie nicht lohnt, hören wir auf.',
    },
    {
      title: 'Gebietsschutz',
      text: 'Pro Branche und Ort arbeite ich nur mit einem Betrieb. Ich mache keine Werbung für Ihre direkte Konkurrenz.',
    },
  ];

  readonly extras = [
    { title: 'Website pflegen', text: 'Texte, Bilder, Öffnungszeiten und Kontaktdaten aktuell halten.' },
    {
      title: 'Bei Google besser gefunden werden',
      text: 'Ihren Eintrag bei Google Maps und Ihre Website so pflegen, dass Kunden aus der Umgebung Sie finden.',
    },
    {
      title: 'Kleine Helfer',
      text: 'Nachricht aufs Handy bei neuer Anfrage, eine einfache Liste aller Anfragen oder nach dem Auftrag eine automatische Bitte um eine Google-Bewertung.',
    },
  ];

  readonly faqs = [
    {
      question: 'Was, wenn keine Anfragen kommen?',
      answer:
        'Dann bekomme ich nichts. Das Werbebudget an Google fällt trotzdem an, aber nur bis zu der Obergrenze, die Sie festlegen. Nach 30 Tagen schauen wir gemeinsam drauf. Lohnt es sich nicht, hören wir auf.',
    },
    {
      question: 'Wer sieht die Anfragen?',
      answer:
        'Die Anfragen gehen direkt an Sie. Ich sehe nur so viel, wie ich zum Abrechnen brauche, zum Beispiel wie viele Anfragen gekommen sind. Wie das genau geregelt ist, halten wir schriftlich fest.',
    },
    {
      question: 'Muss ich etwas technisch machen?',
      answer:
        'Nein. Sie brauchen nur ein Google-Konto, über das die Anzeigen bezahlt werden. Beim Anlegen helfe ich Ihnen. Danach beantworten Sie einfach die Anfragen, wie Sie es gewohnt sind.',
    },
    {
      question: 'Ich habe schon eine Website. Brauche ich trotzdem die neue Seite?',
      answer:
        'Nicht unbedingt. Oft funktioniert eine einfache Seite, die nur auf Anfragen ausgelegt ist, besser. Das schauen wir uns im Gespräch gemeinsam an.',
    },
    {
      question: 'Wie schnell geht es los?',
      answer:
        'Meist wenige Tage nach dem Gespräch. Wie viele Anfragen dann kommen, hängt davon ab, wie viele Menschen in Ihrer Gegend gerade suchen. Das kann niemand vorher sicher sagen.',
    },
    {
      question: 'Warum sind Sie nur abends und am Wochenende erreichbar?',
      answer:
        'Ich mache das nebenberuflich. Die Anzeigen laufen trotzdem rund um die Uhr, und die Anfragen gehen direkt an Sie. Sie verpassen also nichts. Bei Fragen melde ich mich abends oder am Wochenende.',
    },
  ];

  contactData = LocalBusinessComponent.emptyContactData();

  successMessage = '';
  errorMessage = '';
  isSending = false;
  /** Mobile action bar; hidden while (or after) the contact form is on screen. */
  showActionBar = true;

  constructor(
    private seoService: SeoService,
    private route: ActivatedRoute,
    @Inject(PLATFORM_ID) platformId: object,
  ) {
    this.isBrowser = isPlatformBrowser(platformId);
  }

  ngOnInit(): void {
    this.applySeo();

    const requestedTopic = this.route.snapshot.queryParamMap.get('anliegen');
    if (requestedTopic && this.topics.some((topic) => topic.value === requestedTopic)) {
      this.contactData.topic = requestedTopic;
    }
  }

  ngAfterViewInit(): void {
    if (!this.isBrowser || !this.contactSection || typeof IntersectionObserver === 'undefined') {
      return;
    }

    this.contactObserver = new IntersectionObserver(([entry]) => {
      this.showActionBar = !entry.isIntersecting && entry.boundingClientRect.top > 0;
    });
    this.contactObserver.observe(this.contactSection.nativeElement);
  }

  ngOnDestroy(): void {
    this.contactObserver?.disconnect();
    this.seoService.removeJsonLd(SCHEMA_ID);
  }

  private applySeo(): void {
    this.seoService.updateTags({
      title: 'Google-Anzeigen für Betriebe am Hochrhein | Robin Gerth',
      description:
        'Mehr Anfragen aus Waldshut, Lörrach, Bad Säckingen und Umgebung: Ich richte Google-Anzeigen und eine einfache Anfrageseite ein und werde überwiegend nach Ergebnis bezahlt.',
      url: buildLocalizedUrl('de', LOCAL_BUSINESS_PATH),
      locale: 'de',
    });

    // German only: no language alternates, so drop the ones other pages set.
    this.seoService.setHreflangAlternates([]);
    this.seoService.setJsonLd(SCHEMA_ID, buildLocalServiceSchema());
  }

  private static emptyContactData() {
    return { name: '', email: '', phone: '', location: '', topic: DEFAULT_TOPIC, message: '', privacyChecked: false };
  }

  getTopicLabel(value: string): string {
    return this.topics.find((topic) => topic.value === value)?.label ?? value;
  }

  /**
   * sendMail.php only reads name, email and message (and sends HTML mail),
   * so the extra fields are folded into the message instead of changing the endpoint.
   */
  buildPayload() {
    const escape = (value: string) =>
      value.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
    const lines = [
      '<strong>Anfrage über robin-gerth.de/de/lokale-betriebe</strong>',
      `Anliegen: ${escape(this.getTopicLabel(this.contactData.topic))}`,
      `Ort: ${escape(this.contactData.location.trim()) || '–'}`,
      `Telefon: ${escape(this.contactData.phone.trim()) || '–'}`,
      '',
      escape(this.contactData.message.trim()).replace(/\r?\n/g, '<br>'),
    ];

    return {
      name: this.contactData.name.trim(),
      email: this.contactData.email.trim(),
      message: lines.join('<br>'),
    };
  }

  onSubmit(ngForm: NgForm): void {
    if (!ngForm.submitted || !ngForm.form.valid || this.isSending) return;

    this.isSending = true;
    this.http
      .post(this.endPoint, JSON.stringify(this.buildPayload()), {
        headers: { 'Content-Type': 'application/json' },
      })
      .subscribe({
        next: () => this.handleSuccess(ngForm),
        error: (error) => this.handleError(error),
      });
  }

  private handleSuccess(ngForm: NgForm): void {
    this.isSending = false;
    this.successMessage = 'Danke! Ihre Nachricht ist angekommen. Ich melde mich abends oder am Wochenende bei Ihnen.';
    this.errorMessage = '';
    this.contactData = LocalBusinessComponent.emptyContactData();
    ngForm.resetForm(this.contactData);
  }

  private handleError(error: unknown): void {
    this.isSending = false;
    this.errorMessage = `Das hat leider nicht geklappt. Bitte versuchen Sie es noch einmal oder schreiben Sie direkt an ${CONTACT_EMAIL}.`;
    this.successMessage = '';
    console.error(error);
  }

  scrollToContact(event: Event): void {
    if (!this.isBrowser) return;
    event.preventDefault();
    const target = document.getElementById('kontakt');
    target?.scrollIntoView({ behavior: 'smooth' });
    // With mouse/trackpad, let the visitor start typing right away. On touch devices this
    // would pop up the keyboard and hide the form, so they tap the field themselves.
    if (window.matchMedia?.('(pointer: fine)').matches) {
      window.setTimeout(() => document.getElementById('lb-name')?.focus({ preventScroll: true }), 450);
    }
  }
}
