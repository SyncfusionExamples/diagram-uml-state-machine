import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import { DiagramConstraints, getUmlStateMachineSymbols } from '@syncfusion/ej2-diagrams';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({
      imports: [AppComponent]
    }).compileComponents();
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the editor toolbar, symbol palette, canvas, and inspector', () => {
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[aria-label="Editor toolbar"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="UML state machine symbols"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Diagram canvas"]')).not.toBeNull();
    expect(root.querySelector('[aria-label="Properties"]')).not.toBeNull();
  });

  it('offers every state, pseudostate, and transition supported by the feature', () => {
    const supportedIds: string[] = getUmlStateMachineSymbols().map((symbol) => symbol.id || '');
    const renderedSymbols: string[] = fixture.componentInstance.paletteSymbolIds;
    expect(renderedSymbols).toEqual(supportedIds);
    expect(renderedSymbols).toContain('uml_Transition');
    expect(renderedSymbols).toContain('uml_Orthogonal');
    expect(renderedSymbols).toContain('uml_EntryPoint');
    expect(renderedSymbols).toContain('uml_Terminate');
  });

  it('exposes an editable sample with a composite state and guarded transitions', () => {
    const model = fixture.componentInstance.sampleModel;
    expect(model.states?.some((state) => state.type === 'Orthogonal')).toBeTrue();
    expect(model.transitions?.some((transition) => !!transition.guard)).toBeTrue();
    expect(model.notes?.length).toBeGreaterThan(0);
  });

  it('shows the configured validation mode in the diagram settings', () => {
    const root: HTMLElement = fixture.nativeElement;
    const validationLabel = Array.from(root.querySelectorAll('label'))
      .find((label) => label.textContent?.includes('Validation mode'));
    const validationMode = validationLabel?.querySelector('select') as HTMLSelectElement;

    expect(validationMode.value).toBe(fixture.componentInstance.validationMode);
  });

  it('keeps the incompatible line-routing constraint disabled for transition drawing', () => {
    expect(fixture.componentInstance.diagram!.constraints & DiagramConstraints.LineRouting).toBe(0);
  });

  it('adds a state from the toolbar to the live diagram model', () => {
    const component = fixture.componentInstance;
    const initialCount = component.diagram!.umlStateMachineDiagramModel.states?.length ?? 0;
    const addState = fixture.nativeElement.querySelector('button[title="Add a state"]') as HTMLButtonElement;

    addState.click();
    fixture.detectChanges();

    expect(component.diagram!.umlStateMachineDiagramModel.states?.length).toBe(initialCount + 1);
  });
});
