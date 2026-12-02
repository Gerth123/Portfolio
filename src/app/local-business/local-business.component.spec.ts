import { ComponentFixture, TestBed } from '@angular/core/testing';
import { provideHttpClient } from '@angular/common/http';
import { HttpTestingController, provideHttpClientTesting } from '@angular/common/http/testing';
import { DOCUMENT } from '@angular/common';
import { ActivatedRoute, convertToParamMap, provideRouter } from '@angular/router';
import { NgForm } from '@angular/forms';

import { LocalBusinessComponent } from './local-business.component';

describe('LocalBusinessComponent', () => {
  let fixture: ComponentFixture<LocalBusinessComponent>;
  let component: LocalBusinessComponent;
  let queryParams: Record<string, string>;

  async function setup(params: Record<string, string> = {}) {
    queryParams = params;
    await TestBed.configureTestingModule({
      imports: [LocalBusinessComponent],
      providers: [
        provideRouter([]),
        provideHttpClient(),
        provideHttpClientTesting(),
        { provide: ActivatedRoute, useValue: { snapshot: { queryParamMap: convertToParamMap(queryParams) } } },
      ],
    }).compileComponents();

    fixture = TestBed.createComponent(LocalBusinessComponent);
    component = fixture.componentInstance;
    fixture.detectChanges();
  }

  afterEach(() => {
    TestBed.inject(DOCUMENT).getElementById('local-service-schema')?.remove();
  });

  it('renders the German page with its main heading and contact CTA', async () => {
    await setup();
    const el: HTMLElement = fixture.nativeElement;

    expect(el.querySelector('h1')?.textContent).toContain('Mehr Anfragen aus Ihrer Region');
    expect(el.querySelector('.lb-hero-actions .btn-portfolio')?.textContent).toContain('Kostenloses Erstgespräch');
    expect(el.querySelectorAll('.lb-faq-item').length).toBeGreaterThanOrEqual(5);
  });

  it('preselects the ads topic by default', async () => {
    await setup();
    expect(component.contactData.topic).toBe('anzeigen');
  });

  it('preselects a topic from the "anliegen" query parameter and ignores unknown values', async () => {
    await setup({ anliegen: 'website' });
    expect(component.contactData.topic).toBe('website');

    TestBed.resetTestingModule();
    await setup({ anliegen: 'unbekannt' });
    expect(component.contactData.topic).toBe('anzeigen');
  });

  it('sets title, description and ProfessionalService JSON-LD without hreflang alternates', async () => {
    await setup();
    const doc = TestBed.inject(DOCUMENT);

    expect(doc.title).toContain('Hochrhein');
    expect(doc.querySelector("meta[name='description']")?.getAttribute('content')).toContain('Waldshut');
    expect(doc.querySelectorAll("link[rel='alternate'][hreflang]").length).toBe(0);

    const schema = JSON.parse(doc.getElementById('local-service-schema')?.textContent ?? '{}');
    expect(schema['@type']).toBe('ProfessionalService');
    expect(schema.address.addressLocality).toBe('Dogern');
    expect(schema.address.streetAddress).toBeUndefined();
    expect(schema.aggregateRating).toBeUndefined();
  });

  it('folds topic, location and phone into the message and escapes HTML', async () => {
    await setup();
    component.contactData = {
      ...component.contactData,
      name: 'Hans-Peter Muster',
      email: 'hp@example.com',
      phone: '+49 7751 123',
      location: 'Bad Säckingen',
      message: 'Hallo <b>Test</b>\nzweite Zeile',
    };

    const payload = component.buildPayload();

    expect(payload.name).toBe('Hans-Peter Muster');
    expect(payload.message).toContain('Anliegen: Google-Anzeigen');
    expect(payload.message).toContain('Ort: Bad Säckingen');
    expect(payload.message).toContain('Telefon: +49 7751 123');
    expect(payload.message).toContain('Hallo &lt;b&gt;Test&lt;/b&gt;<br>zweite Zeile');
  });

  it('posts the payload to sendMail.php and resets the form on success', async () => {
    await setup();
    const http = TestBed.inject(HttpTestingController);
    component.contactData = {
      ...component.contactData,
      name: 'Anna',
      email: 'anna@example.com',
      message: 'Ich habe eine Entrümpelungsfirma.',
      privacyChecked: true,
      topic: 'website',
    };
    const form = { submitted: true, form: { valid: true }, resetForm: jasmine.createSpy('resetForm') } as unknown as NgForm;

    component.onSubmit(form);
    const req = http.expectOne('https://robin-gerth.de/sendMail.php');
    expect(JSON.parse(req.request.body).email).toBe('anna@example.com');
    req.flush({});

    expect(component.successMessage).toContain('Danke');
    expect(component.contactData.topic).toBe('anzeigen');
    expect(component.contactData.message).toBe('');
    http.verify();
  });
});
