import { ComponentFixture, TestBed } from '@angular/core/testing';
import {
  DiagramEvent,
  DiagramConstraints,
  getUmlStateMachineSymbols,
  UmlStateMachineElementType,
  UmlStateModel
} from '@syncfusion/ej2-diagrams';
import { AppComponent } from './app.component';
import { stateMachineTemplates } from './state-machine-templates';

describe('AppComponent', () => {
  let fixture: ComponentFixture<AppComponent>;

  beforeEach(async () => {
    await TestBed.configureTestingModule({ imports: [AppComponent] }).compileComponents();
    fixture = TestBed.createComponent(AppComponent);
    fixture.detectChanges();
  });

  afterEach(() => fixture.destroy());

  it('renders the palette, canvas and inspector without an overview', () => {
    const root: HTMLElement = fixture.nativeElement;
    expect(root.querySelector('[aria-label="UML state machine symbols"]')).not.toBeNull();
    expect(root.querySelector('#stateMachineDiagram')).not.toBeNull();
    expect(root.querySelector('#stateMachineOverview')).toBeNull();
    expect(root.querySelector('[role="tablist"]')).not.toBeNull();
  });

  it('does not render simulation controls or a simulation panel', () => {
    const root: HTMLElement = fixture.nativeElement;
    expect(Array.from(root.querySelectorAll('button')).some((button) => button.textContent?.trim() === 'Simulate')).toBeFalse();
    expect(root.querySelector('.sim-panel')).toBeNull();
    expect(root.querySelector('.sim-banner')).toBeNull();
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

  it('hides state kind while retaining pseudostate kind', () => {
    const component = fixture.componentInstance;
    const root: HTMLElement = fixture.nativeElement;
    const state = component.diagram!.getStateMachineElement(UmlStateMachineElementType.State, 'cart')!;
    component.selected = {
      type: UmlStateMachineElementType.State,
      id: 'cart',
      element: state.element as unknown as Record<string, unknown>
    };
    fixture.detectChanges();

    const hasKindField = () => Array.from(root.querySelectorAll('label.field'))
      .some((label) => label.textContent?.trim().startsWith('Kind'));
    expect(hasKindField()).toBeFalse();

    const pseudostate = component.diagram!.getStateMachineElement(UmlStateMachineElementType.Pseudostate, 'start')!;
    component.selected = {
      type: UmlStateMachineElementType.Pseudostate,
      id: 'start',
      element: pseudostate.element as unknown as Record<string, unknown>
    };
    fixture.detectChanges();
    expect(hasKindField()).toBeTrue();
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

  it('preserves the selected connector routing after drawing a transition', async () => {
    const component = fixture.componentInstance;
    const transitionId = component.diagram!.umlStateMachineDiagramModel.transitions![0].id!;

    for (const type of ['Straight', 'Bezier'] as const) {
      component.setConnectorType({ target: { value: type } } as unknown as Event);
      await component.diagram!.triggerEvent(DiagramEvent.stateMachineElementChange, {
        elementType: UmlStateMachineElementType.Transition,
        elementId: transitionId,
        action: 'Add',
        source: 'Interaction',
        interaction: 'Draw',
        state: 'Changed'
      });

      const transition = component.diagram!.getStateMachineElement(
        UmlStateMachineElementType.Transition,
        transitionId
      );
      expect((transition?.element as { connectorType?: string } | undefined)?.connectorType).toBe(type);
    }
  });

  it('adds a state from the floating tool bar', () => {
    const component = fixture.componentInstance;
    const before = component.diagram!.umlStateMachineDiagramModel.states?.length ?? 0;
    (fixture.nativeElement.querySelector('button[title="Add a state"]') as HTMLButtonElement).click();
    fixture.detectChanges();
    expect(component.diagram!.umlStateMachineDiagramModel.states?.length).toBe(before + 1);
  });

});
