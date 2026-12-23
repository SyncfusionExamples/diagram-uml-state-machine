import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  DiagramConstraints,
  getUmlStateMachineSymbols,
  UmlStateMachineElementType,
  UmlStateModel
} from '@syncfusion/ej2-diagrams';
import { AppComponent } from './app.component';
import { stateMachineTemplates } from './state-machine-templates';
import { StateMachineSimulator } from './state-machine-simulator';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AppComponent] }).compileComponents();
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the palette, canvas, minimap and inspector', () => {
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[aria-label="UML state machine symbols"]')).not.toBeNull();
    expect(root.querySelector('#stateMachineDiagram')).not.toBeNull();
    expect(root.querySelector('#stateMachineOverview')).not.toBeNull();
    expect(root.querySelector('[role="tablist"]')).not.toBeNull();
  });

  it('offers every state and pseudostate symbol without a transition symbol', () => {
    const component = fixture.componentInstance;
    const expectedSymbols = getUmlStateMachineSymbols().filter((symbol) => symbol.id !== 'uml_Transition');
    expect(component.symbolCount).toBe(expectedSymbols.length);
    expect(component.paletteSymbols.map((symbol) => symbol.id)).toEqual(expectedSymbols.map((symbol) => symbol.id));
  });

  it('shows stored or rendered dimensions for selected states', () => {
    const component = fixture.componentInstance;
    const nodes = component.diagram!.nameTable as Record<string, { width: number; height: number }>;
    const root: HTMLElement = fixture.nativeElement;

    for (const id of ['invoicing', 'captured']) {
      const state = component.diagram!.getStateMachineElement(UmlStateMachineElementType.State, id)!;
      component.selected = {
        type: UmlStateMachineElementType.State,
        id,
        element: state.element as unknown as Record<string, unknown>
      };
      fixture.detectChanges();

      const stateElement = state.element as UmlStateModel;
      const width = String(stateElement.width ?? nodes[`sm_${id}`].width);
      const height = String(stateElement.height ?? nodes[`sm_${id}`].height);
      expect(component.propertyValue('width')).toBe(width);
      expect(component.propertyValue('height')).toBe(height);
      expect(root.querySelector<HTMLInputElement>('label.field input[type="number"]')?.value).toBe(width);
      expect(root.querySelectorAll<HTMLInputElement>('label.field input[type="number"]')[1]?.value).toBe(height);
    }
  });

  it('does not expose transition kind or automatic arrangement controls', () => {
    const component = fixture.componentInstance;
    component.selected = { type: UmlStateMachineElementType.Transition, id: 'open', element: { id: 'open' } };
    fixture.detectChanges();

    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[aria-label="Arrange automatically"]')).toBeNull();
    expect(Array.from(root.querySelectorAll('label')).some((label) => label.textContent?.trim() === 'Kind')).toBeFalse();
  });

  it('loads every template without UML validation issues', () => {
    const component = fixture.componentInstance;
    for (const template of stateMachineTemplates) {
      component.loadTemplate(template);
      fixture.detectChanges();
      expect(component.diagram!.validateStateMachine()).withContext(template.title).toEqual([]);
    }
  });

  it('keeps line routing off for transition drawing', () => {
    expect(fixture.componentInstance.diagram!.constraints & DiagramConstraints.LineRouting).toBe(0);
  });

  it('adds a state from the floating tool bar', () => {
    const component = fixture.componentInstance;
    const before = component.diagram!.umlStateMachineDiagramModel.states?.length ?? 0;
    (fixture.nativeElement.querySelector('button[title="Add a state"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.diagram!.umlStateMachineDiagramModel.states?.length).toBe(before + 1);
  });

  it('starts and stops a simulation', () => {
    const component = fixture.componentInstance;
    component.startSimulation();
    fixture.detectChanges();
    expect(component.simulating).toBeTrue();
    expect(component.activeNames).toEqual(['Shopping cart']);
    component.stopSimulation();
    expect(component.simulating).toBeFalse();
  });
});

describe('StateMachineSimulator', () => {
  const model = (id: string) => JSON.parse(JSON.stringify(stateMachineTemplates.find((t) => t.id === id)!.create()));

  it('enters every region of an orthogonal state and waits for completion', () => {
    const sim = new StateMachineSimulator(model('order'));
    sim.start();
    const fire = (label: string) => sim.fire(sim.availableSteps().find((s) => s.label === label)!);
    fire('checkout [hasItems]');
    fire('pay → [approved]');
    expect(sim.activeLeaves.sort()).toEqual(['invoicing', 'picking']);
    expect(sim.availableSteps().some((s) => s.label === 'completion')).toBeFalse();
    ['picked', 'packed', 'invoiced', 'settled'].forEach(fire);
    expect(sim.availableSteps().map((s) => s.label)).toEqual(['completion']);
    fire('completion');
    expect(sim.activeLeaves).toEqual(['shipped']);
  });

  it('holds a join until every branch arrives', () => {
    const sim = new StateMachineSimulator(model('approval'));
    sim.start();
    sim.fire(sim.availableSteps()[0]);
    expect(sim.activeLeaves.sort()).toEqual(['finance', 'legal']);
    sim.fire(sim.availableSteps()[0]);
    expect(sim.activeLeaves.length).toBe(1);
    const branches = sim.availableSteps().map((s) => s.label);
    expect(branches).toEqual(['[allApproved]', '[else]']);
  });
});
