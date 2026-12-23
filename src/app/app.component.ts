import { AfterViewInit, ChangeDetectorRef, Component, ElementRef, NgZone, OnDestroy, ViewChild } from '@angular/core';
import {
  AvoidLineOverlapping,
  BpmnDiagrams,
  ConnectorModel,
  Diagram,
  DiagramConstraints,
  DiagramTools,
  IExportOptions,
  NodeModel,
  Overview,
  PrintAndExport,
  SnapConstraints,
  SymbolInfo,
  SymbolPalette,
  UmlStateMachine,
  UmlStateMachineElementType,
  UmlStateMachineValidationResult,
  UmlStatePseudostateType,
  UmlStateType,
  UndoRedo,
  getUmlStateMachineSymbols
} from '@syncfusion/ej2-diagrams';
import { StateMachineTemplate, stateMachineTemplates, toned, transitionLook } from './state-machine-templates';
import { SimulationStep, StateMachineSimulator } from './state-machine-simulator';

Diagram.Inject(UmlStateMachine, UndoRedo, PrintAndExport, AvoidLineOverlapping);
SymbolPalette.Inject(BpmnDiagrams);

interface SelectedElement {
  type: UmlStateMachineElementType;
  id: string;
  element: Record<string, unknown>;
}

interface ActivityEntry {
  kind: 'change' | 'warning' | 'error' | 'info';
  title: string;
  detail: string;
  time: string;
}

interface Glow {
  id: string;
  left: number;
  top: number;
  width: number;
  height: number;
  round: boolean;
}

type InspectorTab = 'properties' | 'issues' | 'activity';

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChild('diagramCanvas', { static: true }) diagramCanvas!: ElementRef<HTMLDivElement>;
  @ViewChild('paletteCanvas', { static: true }) paletteCanvas!: ElementRef<HTMLDivElement>;
  @ViewChild('overviewCanvas', { static: true }) overviewCanvas!: ElementRef<HTMLDivElement>;
  @ViewChild('canvasFrame', { static: true }) canvasFrame!: ElementRef<HTMLDivElement>;

  readonly templates = stateMachineTemplates;
  readonly stateTypes = Object.values(UmlStateType);
  readonly pseudostateTypes = Object.values(UmlStatePseudostateType);
  readonly connectorTypes = ['Orthogonal', 'Straight', 'Bezier'];
  readonly validationModes = ['Strict', 'Warn', 'None'];
  readonly labelDisplays = ['Full', 'TriggerGuard', 'TriggerOnly', 'None'];
  readonly paletteSymbols = getUmlStateMachineSymbols().filter((symbol) => symbol.id !== 'uml_Transition');
  readonly symbolCount = this.paletteSymbols.length;
  readonly tones = ['blue', 'violet', 'teal', 'amber', 'rose', 'slate'] as const;

  diagram: Diagram | null = null;
  palette: SymbolPalette | null = null;
  overview: Overview | null = null;

  template: StateMachineTemplate = stateMachineTemplates[0];
  selected: SelectedElement | null = null;
  tab: InspectorTab = 'properties';
  connectorType = 'Orthogonal';
  validationMode = 'Warn';
  labelDisplay = 'Full';
  zoomPercent = 100;
  stats = { states: 0, pseudostates: 0, transitions: 0, regions: 0 };

  issues: UmlStateMachineValidationResult[] = [];
  validated = false;
  activity: ActivityEntry[] = [];
  toast = '';
  exportOpen = false;
  showJson = false;
  serializedDiagram = '';

  simulating = false;
  simulator: StateMachineSimulator | null = null;
  steps: SimulationStep[] = [];
  glows: Glow[] = [];

  private elementCounter = 1;
  private toastTimer = 0;
  private resizeObserver: ResizeObserver | null = null;

  constructor(private zone: NgZone, private changes: ChangeDetectorRef) {}

  get isDrawingTransition(): boolean {
    return this.diagram?.tool === DiagramTools.DrawOnce;
  }

  get errorCount(): number {
    return this.issues.filter((issue) => issue.severity === 'Error').length;
  }

  get warningCount(): number {
    return this.issues.filter((issue) => issue.severity === 'Warning').length;
  }

  get activeNames(): string[] {
    return this.simulator ? this.simulator.activeLeaves.map((id) => this.simulator!.nameOf(id)) : [];
  }

  ngAfterViewInit(): void {
    this.diagram = new Diagram({
      width: '100%',
      height: '100%',
      constraints: DiagramConstraints.Default | DiagramConstraints.UndoRedo | DiagramConstraints.AvoidLineOverlapping,
      backgroundColor: '#F7F9FC',
      snapSettings: {
        constraints: SnapConstraints.ShowLines,
        gridType: 'Dots',
        horizontalGridlines: { lineColor: '#C9D3E3', lineIntervals: [1, 19] },
        verticalGridlines: { lineColor: '#C9D3E3', lineIntervals: [1, 19] }
      },
      umlStateMachineDiagramModel: this.template.create(),
      selectionChange: () => window.setTimeout(() => this.zone.run(() => this.refreshSelection()), 0),
      scrollChange: () => this.zone.run(() => {
        this.zoomPercent = Math.round((this.diagram?.scrollSettings.currentZoom || 1) * 100);
        this.placeGlows();
      }),
      historyChange: () => this.zone.run(() => this.refreshStats()),
      stateMachineValidation: (args) => this.zone.run(() => {
        this.log(args.severity === 'Error' ? 'error' : 'warning', String(args.rule), args.message);
      }),
      stateMachineElementChange: (args) => this.zone.run(() => {
        if (args.state === 'Changed' && args.source !== 'Load') {
          this.log('change', `${args.action} ${args.elementType}`, args.elementId);
        }
      })
    });
    this.diagram.appendTo(this.diagramCanvas.nativeElement);

    this.palette = new SymbolPalette({
      width: '100%',
      height: '100%',
      expandMode: 'Multiple',
      palettes: [{ id: 'uml-state-machine', title: 'UML state machine', expanded: true, symbols: this.paletteSymbols }],
      symbolHeight: 72,
      symbolWidth: 94,
      symbolMargin: { left: 4, right: 4, top: 6, bottom: 6 },
      symbolPreview: { height: 64, width: 120 },
      enableSearch: true,

      getSymbolInfo: (symbol: NodeModel | ConnectorModel): SymbolInfo => {
        const title = (symbol.id || '').replace('uml_', '').replace(/([a-z])([A-Z])/g, '$1 $2');
        // Pseudostates are small fixed-size shapes: draw them at their real size instead of stretching them.
        const node = symbol as NodeModel;
        const small = (node.width || 0) <= 40 && (node.height || 0) <= 40;
        return { description: { text: title, overflow: 'Wrap' }, tooltip: title, fit: !small };
      }
    });
    this.palette.appendTo(this.paletteCanvas.nativeElement);
    // With search turned on the palette does not open its first group by itself, so it is opened here.
    window.setTimeout(() => {
      const header = this.paletteCanvas.nativeElement.querySelector('.e-acrdn-header[aria-expanded="false"]') as HTMLElement | null;
      header?.click();
    }, 0);

    this.overview = new Overview({ width: '100%', height: '100%', sourceID: this.diagramCanvas.nativeElement.id });
    this.overview.appendTo(this.overviewCanvas.nativeElement);

    this.resizeObserver = new ResizeObserver(() => this.placeGlows());
    this.resizeObserver.observe(this.canvasFrame.nativeElement);

    this.refreshStats();
    this.log('info', 'Template loaded', this.template.title);
    this.changes.detectChanges();
    window.setTimeout(() => this.zone.run(() => this.fit()), 60);
  }

  ngOnDestroy(): void {
    window.clearTimeout(this.toastTimer);
    this.resizeObserver?.disconnect();
    this.overview?.destroy();
    this.palette?.destroy();
    this.diagram?.destroy();
  }

  // Templates -------------------------------------------------------------------------------------

  loadTemplate(template: StateMachineTemplate): void {
    if (!this.diagram) return;
    this.stopSimulation();
    this.template = template;
    this.diagram.umlStateMachineDiagramModel = template.create();
    this.diagram.dataBind();
    this.diagram.clearHistory();
    this.selected = null;
    this.issues = [];
    this.validated = false;
    this.fit();
    this.refreshStats();
    this.log('info', 'Template loaded', template.title);
    this.notify(`${template.title} loaded`);
  }

  // Editing ---------------------------------------------------------------------------------------

  addState(): void {
    if (!this.diagram) return;
    const n = this.elementCounter++;
    const center = this.visibleCenter();
    this.diagram.addStateMachineElement(UmlStateMachineElementType.State, {
      id: `state${n}`,
      name: `New state ${n}`,
      offsetX: center.x + (n % 3) * 30,
      offsetY: center.y + (n % 3) * 30,
      ...toned('blue')
    } as never);
    this.notify('State added');
  }

  removeSelected(): void {
    if (!this.diagram || !this.selected) return;
    this.diagram.removeStateMachineElement(this.selected.type, this.selected.id);
    this.selected = null;
    this.refreshSelection();
  }

  toggleTransitionTool(): void {
    if (!this.diagram) return;
    const active = this.isDrawingTransition;
    this.diagram.tool = active ? DiagramTools.Default : DiagramTools.DrawOnce;
    this.diagram.drawingObject = active
      ? {} as NodeModel
      : { type: this.connectorType, style: transitionLook.style } as ConnectorModel;
    this.notify(active ? 'Select tool' : 'Drag from one state to another to add a transition');
  }

  selectTool(): void {
    if (!this.diagram) return;
    this.diagram.tool = DiagramTools.Default;
    this.diagram.drawingObject = {} as NodeModel;
  }

  setConnectorType(event: Event): void {
    this.connectorType = (event.target as HTMLSelectElement).value;
    if (this.isDrawingTransition && this.diagram) {
      this.diagram.drawingObject = { type: this.connectorType } as ConnectorModel;
    }
  }

  updateSelected(key: string, value: unknown): void {
    this.applyToSelected({ [key]: value });
  }

  /** Updates the selected element through the state machine API and keeps it selected. */
  private applyToSelected(change: Record<string, unknown>): void {
    if (!this.diagram || !this.selected) return;
    const { type, id } = this.selected;
    this.diagram.updateStateMachineElement(type, id, change as never);
    // Updating re-creates the element's diagram objects, which clears the selection; select it again.
    const item = (this.diagram.nameTable as Record<string, NodeModel>)[`sm_${id}`];
    if (item) this.diagram.select([item]);
    this.refreshSelection();
  }

  propertyValue(key: string): string {
    const value = this.selected?.element[key];
    if (value !== undefined && value !== null) return String(value);
    if ((key === 'width' || key === 'height') && this.selected?.type === UmlStateMachineElementType.State) {
      const node = (this.diagram?.nameTable as Record<string, NodeModel> | undefined)?.[`sm_${this.selected.id}`];
      const dimension = node?.[key];
      return dimension === undefined || dimension === null ? '' : String(dimension);
    }
    return '';
  }

  styleValue(key: string, fallback: string): string {
    const style = this.selected?.element['style'] as Record<string, unknown> | undefined;
    return style?.[key] === undefined ? fallback : String(style[key]);
  }

  textStyleValue(key: string, fallback: string): string {
    const style = this.selected?.element['textStyle'] as Record<string, unknown> | undefined;
    return style?.[key] === undefined ? fallback : String(style[key]);
  }

  onPropertyChange(key: string, event: Event): void {
    const input = event.target as HTMLInputElement | HTMLSelectElement;
    const value = input instanceof HTMLInputElement && input.type === 'checkbox'
      ? input.checked
      : input instanceof HTMLInputElement && input.type === 'number' ? Number(input.value) : input.value;
    this.updateSelected(key, value);
  }

  onStyleChange(key: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const style = (this.selected?.element['style'] || {}) as Record<string, unknown>;
    this.updateSelected('style', { ...style, [key]: input.type === 'number' ? Number(input.value) : input.value });
  }

  onTextStyleChange(key: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    const style = (this.selected?.element['textStyle'] || {}) as Record<string, unknown>;
    this.updateSelected('textStyle', { ...style, [key]: input.type === 'number' ? Number(input.value) : input.value });
  }

  applyTone(tone: (typeof this.tones)[number]): void {
    this.applyToSelected(toned(tone) as Record<string, unknown>);
  }

  behaviorValue(type: string): string {
    const behaviors = this.selected?.element['behaviors'] as Array<Record<string, unknown>> | undefined;
    const behavior = behaviors?.find((item) => item['type'] === type)?.['behavior'];
    return behavior === undefined ? '' : String(behavior);
  }

  updateBehavior(type: string, event: Event): void {
    if (!this.selected) return;
    const value = (event.target as HTMLInputElement).value.trim();
    const behaviors = ((this.selected.element['behaviors'] as Array<Record<string, unknown>> | undefined) || [])
      .filter((item) => item['type'] !== type);
    if (value) behaviors.push({ type, behavior: value });
    this.updateSelected('behaviors', behaviors);
  }

  setDiagramOption(key: 'validationMode' | 'labelDisplay', event: Event): void {
    const value = (event.target as HTMLSelectElement).value;
    if (key === 'validationMode') this.validationMode = value;
    if (key === 'labelDisplay') this.labelDisplay = value;
    if (!this.diagram) return;
    const model = JSON.parse(this.diagram.saveDiagram())['umlStateMachineDiagramModel'] as Record<string, unknown>;
    model[key] = value;
    this.diagram.umlStateMachineDiagramModel = model as never;
    this.diagram.dataBind();
  }

  // Validation ------------------------------------------------------------------------------------

  validate(): void {
    if (!this.diagram) return;
    this.issues = this.diagram.validateStateMachine();
    this.validated = true;
    this.tab = 'issues';
    this.notify(this.issues.length ? `${this.issues.length} issue${this.issues.length === 1 ? '' : 's'} found` :
      'Validation passed');
  }

  focusIssue(issue: UmlStateMachineValidationResult): void {
    if (!this.diagram) return;
    const item = (this.diagram.nameTable as Record<string, NodeModel & { wrapper: { bounds: never } }>)[`sm_${issue.elementId}`];
    if (item) {
      this.diagram.select([item]);
      this.diagram.bringIntoView(item.wrapper.bounds);
    }
  }

  // Simulation ------------------------------------------------------------------------------------

  startSimulation(): void {
    if (!this.diagram) return;
    const model = JSON.parse(this.diagram.saveDiagram())['umlStateMachineDiagramModel'] || {};
    this.simulator = new StateMachineSimulator(model);
    this.simulator.start();
    this.simulating = true;
    this.diagram.clearSelection();
    this.diagram.tool = DiagramTools.ZoomPan;
    this.afterStep();
    this.notify('Simulation started · choose an event to fire');
  }

  restartSimulation(): void {
    this.simulator?.start();
    this.afterStep();
  }

  fire(step: SimulationStep): void {
    if (!this.simulator) return;
    this.simulator.fire(step);
    this.log('info', `Fired ${step.label}`, `${step.from} → ${step.to}`);
    this.afterStep();
  }

  stopSimulation(): void {
    if (!this.simulating) return;
    this.simulating = false;
    this.simulator = null;
    this.steps = [];
    this.glows = [];
    if (this.diagram) this.diagram.tool = DiagramTools.Default;
  }

  private afterStep(): void {
    this.steps = this.simulator ? this.simulator.availableSteps() : [];
    this.placeGlows();
  }

  private placeGlows(): void {
    if (!this.simulating || !this.simulator) {
      this.glows = [];
      return;
    }
    const frame = this.canvasFrame.nativeElement.getBoundingClientRect();
    this.glows = this.simulator.activeLeaves.map((id) => {
      const element = document.getElementById(`sm_${id}_groupElement`) || document.getElementById(`sm_${id}_content`);
      const rect = element?.getBoundingClientRect();
      if (!rect || !rect.width) return null;
      const round = rect.width < 40 && rect.height < 40;
      return { id, left: rect.left - frame.left, top: rect.top - frame.top, width: rect.width, height: rect.height, round };
    }).filter((glow): glow is Glow => !!glow);
  }

  // Files, view and export -------------------------------------------------------------------------

  openJson(): void {
    if (!this.diagram) return;
    this.serializedDiagram = JSON.stringify(JSON.parse(this.diagram.saveDiagram())['umlStateMachineDiagramModel'], null, 2);
    this.showJson = true;
  }

  applyJson(): void {
    if (!this.diagram) return;
    try {
      this.diagram.umlStateMachineDiagramModel = JSON.parse(this.serializedDiagram);
      this.diagram.dataBind();
      this.fit();
      this.refreshStats();
      this.showJson = false;
      this.notify('Model applied from JSON');
    } catch (error) {
      this.notify(`Invalid JSON: ${error instanceof Error ? error.message : String(error)}`);
    }
  }

  onJsonChange(event: Event): void {
    this.serializedDiagram = (event.target as HTMLTextAreaElement).value;
  }

  downloadJson(): void {
    if (!this.diagram) return;
    const blob = new Blob([this.diagram.saveDiagram()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = `${this.template.id}-state-machine.json`;
    link.click();
    URL.revokeObjectURL(url);
    this.exportOpen = false;
    this.notify('Diagram JSON downloaded');
  }

  uploadJson(event: Event): void {
    const file = (event.target as HTMLInputElement).files?.[0];
    if (!file || !this.diagram) return;
    file.text().then((text) => this.zone.run(() => {
      try {
        this.diagram!.loadDiagram(text);
        this.fit();
        this.refreshStats();
        this.notify(`${file.name} opened`);
      } catch {
        this.notify('This file is not a saved diagram');
      }
    }));
    (event.target as HTMLInputElement).value = '';
  }

  exportImage(format: 'PNG' | 'SVG' | 'JPG'): void {
    if (!this.diagram) return;
    const options: IExportOptions = { format, fileName: `${this.template.id}-state-machine`, mode: 'Download', region: 'Content',
      margin: { left: 24, right: 24, top: 24, bottom: 24 } };
    this.diagram.exportDiagram(options);
    this.exportOpen = false;
    this.notify(`Exported as ${format}`);
  }

  print(): void {
    this.exportOpen = false;
    this.diagram?.print({ region: 'Content', margin: { left: 24, right: 24, top: 24, bottom: 24 } });
  }

  undo(): void {
    this.diagram?.undo();
  }

  redo(): void {
    this.diagram?.redo();
  }

  zoom(factor: number): void {
    this.diagram?.zoomTo({ type: factor > 0 ? 'ZoomIn' : 'ZoomOut', zoomFactor: Math.abs(factor) });
  }

  fit(): void {
    this.diagram?.fitToPage({ mode: 'Page', region: 'Content', margin: { left: 30, right: 30, top: 70, bottom: 30 },
      canZoomIn: true });
    window.setTimeout(() => this.zone.run(() => this.placeGlows()), 50);
  }

  // Helpers ---------------------------------------------------------------------------------------

  timeAgo(entry: ActivityEntry): string {
    return entry.time;
  }

  private visibleCenter(): { x: number; y: number } {
    const diagram = this.diagram!;
    const zoom = diagram.scrollSettings.currentZoom || 1;
    const rect = this.diagramCanvas.nativeElement.getBoundingClientRect();
    return {
      x: ((diagram.scrollSettings.horizontalOffset || 0) + rect.width / 2) / zoom,
      y: ((diagram.scrollSettings.verticalOffset || 0) + rect.height / 2) / zoom
    };
  }

  private refreshStats(): void {
    if (!this.diagram) return;
    const model = JSON.parse(this.diagram.saveDiagram())['umlStateMachineDiagramModel'] || {};
    const stats = { states: 0, pseudostates: 0, transitions: 0, regions: 0 };
    const walk = (container: Record<string, unknown>): void => {
      const states = (container['states'] || []) as Array<Record<string, unknown>>;
      stats.states += states.length;
      stats.pseudostates += ((container['pseudostates'] || []) as unknown[]).length;
      stats.transitions += ((container['transitions'] || []) as unknown[]).length;
      for (const state of states) {
        const regions = (state['regions'] || []) as Array<Record<string, unknown>>;
        stats.regions += regions.length;
        regions.forEach(walk);
      }
    };
    walk(model);
    this.stats = stats;
  }

  private log(kind: ActivityEntry['kind'], title: string, detail: string): void {
    const time = new Date().toLocaleTimeString([], { hour: '2-digit', minute: '2-digit', second: '2-digit' });
    this.activity = [{ kind, title, detail, time }, ...this.activity].slice(0, 60);
  }

  private notify(message: string): void {
    this.toast = message;
    window.clearTimeout(this.toastTimer);
    this.toastTimer = window.setTimeout(() => this.zone.run(() => {
      this.toast = '';
      this.changes.markForCheck();
    }), 2600);
  }

  private refreshSelection(): void {
    if (!this.diagram) return;
    this.refreshStats();
    const item = (this.diagram.selectedItems?.nodes?.[0] || this.diagram.selectedItems?.connectors?.[0]) as
      (NodeModel | ConnectorModel) & { addInfo?: Record<string, unknown> } | undefined;
    const info = item?.addInfo;
    const type = info?.['umlStateMachine'] as UmlStateMachineElementType | undefined;
    const id = info?.['modelId'];
    if (!type || typeof id !== 'string' || (type as string) === 'NoteAnchor') {
      this.selected = null;
      return;
    }
    const found = this.diagram.getStateMachineElement(type, id);
    this.selected = found ? { type, id, element: found.element as unknown as Record<string, unknown> } : null;
    if (this.selected) this.tab = 'properties';
  }
}
