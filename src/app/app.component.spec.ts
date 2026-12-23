import { ComponentFixture, TestBed } from '@angular/core/testing';
import { AppComponent } from './app.component';
import {
  DiagramConstraints,
  getUmlStateMachineSymbols,
  UmlStateMachineElementType
} from '@syncfusion/ej2-diagrams';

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

  it('offers all supported states and pseudostates without transition symbols', () => {
    const supportedIds: string[] = getUmlStateMachineSymbols()
      .filter((symbol) => symbol.id !== 'uml_Transition')
      .map((symbol) => symbol.id || '');
    const renderedSymbols: string[] = fixture.componentInstance.paletteSymbolIds;
    expect(renderedSymbols).toEqual(supportedIds);
    expect(renderedSymbols).not.toContain('uml_Transition');
    expect(renderedSymbols).toContain('uml_EntryPoint');
    expect(renderedSymbols).toContain('uml_Terminate');
  });

  it('provides JSON save and file load separately from image export options', () => {
    const root: HTMLElement = fixture.nativeElement;
    const saveButton = root.querySelector('button[aria-label="Save diagram"]');
    const loadButton = root.querySelector('button[aria-label="Load diagram"]');
    const fileInput = root.querySelector('input[type="file"][accept*="json"]');
    const exportSelect = root.querySelector('select[aria-label="Export diagram format"]') as HTMLSelectElement;

    expect(saveButton).not.toBeNull();
    expect(loadButton).not.toBeNull();
    expect(fileInput).not.toBeNull();
    expect(Array.from(exportSelect.options).map((option) => option.value).filter(Boolean))
      .toEqual(['PNG', 'JPG', 'SVG']);
    expect(root.querySelector('.json-drawer')).toBeNull();
  });

  it('downloads the diagram JSON from Save Diagram', async () => {
    const component = fixture.componentInstance;
    const createUrl = spyOn(URL, 'createObjectURL').and.returnValue('blob:state-machine');
    spyOn(URL, 'revokeObjectURL');
    let downloadName = '';
    spyOn(HTMLAnchorElement.prototype, 'click').and.callFake(function (this: HTMLAnchorElement): void {
      downloadName = this.download;
    });

    component.saveDiagram();

    const blob = createUrl.calls.argsFor(0)[0] as Blob;
    expect(blob.type).toBe('application/json');
    expect(await blob.text()).toContain('"umlStateMachineDiagramModel"');
    expect(downloadName).toBe('media-player.json');
    expect(component.statusMessage).toBe('Diagram JSON downloaded');
  });

  it('loads nodes, transitions, and layout from a saved JSON file', async () => {
    const component = fixture.componentInstance;
    component.diagram!.updateStateMachineElement(UmlStateMachineElementType.State, 'idle', {
      name: 'Saved idle',
      width: 184,
      offsetX: 440
    });
    component.diagram!.updateStateMachineElement(UmlStateMachineElementType.Transition, 'play', {
      guard: 'ready',
      connectorType: 'Straight'
    });
    component.applyLayout();
    const savedDiagram = component.diagram!.saveDiagram();
    const savedModel = JSON.parse(savedDiagram).umlStateMachineDiagramModel;

    component.resetDiagram();
    const file = new File([savedDiagram], 'saved-state-machine.json', { type: 'application/json' });
    const input = { files: [file], value: 'saved-state-machine.json' } as unknown as HTMLInputElement;
    await component.loadDiagramFile({ target: input } as unknown as Event);

    const restoredState = component.diagram!.getStateMachineElement(UmlStateMachineElementType.State, 'idle')!.element;
    const restoredTransition = component.diagram!.getStateMachineElement(UmlStateMachineElementType.Transition, 'play')!.element;
    expect((restoredState as { name: string }).name).toBe('Saved idle');
    expect((restoredTransition as { guard: string }).guard).toBe('ready');
    expect((restoredTransition as { connectorType: string }).connectorType).toBe('Straight');
    expect(component.diagram!.umlStateMachineDiagramModel.layout?.enabled)
      .toBe(savedModel.layout.enabled);
    expect(input.value).toBe('');
    expect(component.statusMessage).toBe('Diagram loaded from JSON');
  });

  it('exports PNG, JPG, and SVG and resets the dropdown for the next export', () => {
    const component = fixture.componentInstance;
    const exportDiagram = spyOn(component.diagram!, 'exportDiagram').and.returnValue('');
    const select = (fixture.nativeElement as HTMLElement)
      .querySelector('select[aria-label="Export diagram format"]') as HTMLSelectElement;

    for (const format of ['PNG', 'JPG', 'SVG']) {
      select.value = format;
      select.dispatchEvent(new Event('change'));
      expect(exportDiagram).toHaveBeenCalledWith(jasmine.objectContaining({
        format,
        mode: 'Download',
        region: 'Content'
      }));
      expect(component.statusMessage).toBe(`Diagram exported as ${format}`);
      expect(select.value).toBe('');
    }
  });

  it('does not expose the transition Kind property', () => {
    const component = fixture.componentInstance;
    component.selected = {
      type: UmlStateMachineElementType.Transition,
      id: 'transition',
      element: { id: 'transition', kind: 'External' }
    };
    fixture.detectChanges();

    const labels = Array.from((fixture.nativeElement as HTMLElement).querySelectorAll('.properties-content label'));
    expect(labels.some((label) => label.textContent?.trim().startsWith('Kind'))).toBeFalse();
  });

  it('shows the rendered dimensions when a state has no explicit model dimensions', async () => {
    const component = fixture.componentInstance;
    const stateNode = component.diagram!.nodes.find((node) =>
      (node.addInfo as Record<string, unknown> | undefined)?.['modelId'] === 'idle'
    )!;

    component.diagram!.select([stateNode]);
    await new Promise<void>((resolve) => window.setTimeout(resolve, 0));
    fixture.detectChanges();

    const root = fixture.nativeElement as HTMLElement;
    const width = root.querySelector('input[aria-label="Width"]') as HTMLInputElement;
    const height = root.querySelector('input[aria-label="Height"]') as HTMLInputElement;
    expect(Number(width.value)).toBe(Number(stateNode.width));
    expect(Number(height.value)).toBe(Number(stateNode.height));
    expect(width.value).not.toBe('');
    expect(height.value).not.toBe('');

    width.value = '184';
    width.dispatchEvent(new Event('change'));
    fixture.detectChanges();
    const updatedState = component.diagram!.getStateMachineElement(UmlStateMachineElementType.State, 'idle')!.element;
    expect((updatedState as { width: number }).width).toBe(184);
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
