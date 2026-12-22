import { AfterViewInit, Component, ElementRef, OnDestroy, ViewChild } from '@angular/core';
import {
  AvoidLineOverlapping,
  BpmnDiagrams,
  ComplexHierarchicalTree,
  Diagram,
  DiagramConstraints,
  DiagramTools,
  HierarchicalTree,
  IExportOptions,
  LineRouting,
  NodeModel,
  ConnectorModel,
  PrintAndExport,
  SymbolInfo,
  SymbolPalette,
  UmlStateMachine,
  UmlStateMachineElementType,
  UmlStatePseudostateType,
  UmlStateType,
  UndoRedo,
  getUmlStateMachineSymbols
} from '@syncfusion/ej2-diagrams';
import { createStateMachineSample } from './state-machine-sample';

Diagram.Inject(
  UmlStateMachine,
  UndoRedo,
  PrintAndExport,
  HierarchicalTree,
  ComplexHierarchicalTree,
  LineRouting,
  AvoidLineOverlapping
);
SymbolPalette.Inject(BpmnDiagrams);

interface SelectedElement {
  type: UmlStateMachineElementType;
  id: string;
  element: Record<string, unknown>;
}

@Component({
  selector: 'app-root',
  standalone: true,
  templateUrl: './app.component.html',
  styleUrl: './app.component.css'
})
export class AppComponent implements AfterViewInit, OnDestroy {
  @ViewChild('diagramCanvas', { static: true }) diagramCanvas!: ElementRef<HTMLDivElement>;
  @ViewChild('paletteCanvas', { static: true }) paletteCanvas!: ElementRef<HTMLDivElement>;

  readonly sampleModel = createStateMachineSample();
  readonly paletteSymbolIds = getUmlStateMachineSymbols().map((symbol) => symbol.id as string);
  readonly stateTypes = Object.values(UmlStateType);
  readonly pseudostateTypes = Object.values(UmlStatePseudostateType);
  readonly connectorTypes = ['Orthogonal', 'Straight', 'Bezier'];
  readonly validationModes = ['Strict', 'Warn', 'None'];
  readonly labelDisplays = ['Full', 'TriggerGuard', 'TriggerOnly', 'None'];

  diagram: Diagram | null = null;
  palette: SymbolPalette | null = null;
  selected: SelectedElement | null = null;
  selectedLabel = 'Diagram settings';
  statusMessage = 'Ready · drag a symbol onto the canvas to extend the model';
  connectorType = 'Orthogonal';
  validationMode = 'Warn';
  labelDisplay = 'Full';
  diagramName = 'Media player';
  serializedDiagram = '';
  showJson = false;
  private elementCounter = 1;

  get isDrawingTransition(): boolean {
    return this.diagram?.tool === DiagramTools.DrawOnce;
  }

  ngAfterViewInit(): void {
    this.diagram = new Diagram({
      width: '100%',
      height: '100%',
      // EJ2 throws while completing UML transitions when line routing is enabled.
      constraints:
        DiagramConstraints.Default |
        DiagramConstraints.UndoRedo |
        DiagramConstraints.AvoidLineOverlapping,
      snapSettings: { constraints: 0 },
      umlStateMachineDiagramModel: createStateMachineSample(),
      selectionChange: () => window.setTimeout(() => this.refreshSelection(), 0),
      stateMachineValidation: (args) => {
        this.statusMessage = `${args.severity}: ${args.message}`;
      },
      stateMachineElementChange: (args) => {
        if (args.state === 'Changed' && args.source !== 'Load') {
          this.statusMessage = `${args.action} ${args.elementType}: ${args.elementId}`;
        }
      }
    });
    this.diagram.appendTo(this.diagramCanvas.nativeElement);

    this.palette = new SymbolPalette({
      width: '100%',
      height: '100%',
      expandMode: 'Multiple',
      palettes: [{ id: 'uml-state-machine', title: 'State machine', expanded: true, symbols: getUmlStateMachineSymbols() }],
      symbolHeight: 48,
      symbolWidth: 72,
      symbolPreview: { height: 56, width: 120 },
      enableSearch: true,
      getSymbolInfo: (symbol: NodeModel | ConnectorModel): SymbolInfo => {
        const title = (symbol.id || '').replace('uml_', '').replace(/([a-z])([A-Z])/g, '$1 $2');
        return { description: { text: title }, tooltip: title };
      }
    });
    this.palette.appendTo(this.paletteCanvas.nativeElement);
    this.diagram.fitToPage();
    this.refreshSelection();
  }

  ngOnDestroy(): void {
    this.palette?.destroy();
    this.diagram?.destroy();
  }

  addState(): void {
    if (!this.diagram) return;
    const id = `state${this.elementCounter++}`;
    this.diagram.addStateMachineElement(UmlStateMachineElementType.State, {
      id,
      name: `New state ${this.elementCounter - 1}`,
      offsetX: 250 + (this.elementCounter % 4) * 55,
      offsetY: 520 + (this.elementCounter % 3) * 45
    });
    this.statusMessage = 'State added to the diagram';
  }

  removeSelected(): void {
    if (!this.diagram || !this.selected) {
      this.statusMessage = 'Select a state, pseudostate, transition, or note to remove it';
      return;
    }
    this.diagram.removeStateMachineElement(this.selected.type, this.selected.id);
    this.selected = null;
    this.statusMessage = 'Selected element removed';
    this.refreshSelection();
  }

  toggleTransitionTool(): void {
    if (!this.diagram) return;
    const active = this.diagram.tool === DiagramTools.DrawOnce;
    this.diagram.tool = active ? DiagramTools.Default : DiagramTools.DrawOnce;
    this.diagram.drawingObject = active ? {} as NodeModel : { type: this.connectorType } as ConnectorModel;
    this.statusMessage = active
      ? 'Select tool active'
      : `Transition tool · drag between two elements (${this.connectorType})`;
  }

  selectTool(): void {
    if (!this.diagram) return;
    this.diagram.tool = DiagramTools.Default;
    this.diagram.drawingObject = {} as NodeModel;
    this.statusMessage = 'Select tool active';
  }

  setConnectorType(event: Event): void {
    this.connectorType = (event.target as HTMLSelectElement).value;
    if (this.diagram?.tool === DiagramTools.DrawOnce) {
      this.diagram.drawingObject = { type: this.connectorType } as never;
    }
    if (this.selected?.type === UmlStateMachineElementType.Transition) {
      this.updateSelected('connectorType', this.connectorType);
    }
  }

  updateSelected(key: string, value: unknown): void {
    if (!this.diagram || !this.selected) return;
    this.diagram.updateStateMachineElement(
      this.selected.type,
      this.selected.id,
      { [key]: value } as never
    );
    this.refreshSelection();
  }

  updateSelectedStyle(key: string, value: unknown): void {
    if (!this.selected) return;
    const style = (this.selected.element['style'] || {}) as Record<string, unknown>;
    this.updateSelected('style', { ...style, [key]: value });
  }

  updateSelectedTextStyle(key: string, value: unknown): void {
    if (!this.selected) return;
    const textStyle = (this.selected.element['textStyle'] || {}) as Record<string, unknown>;
    this.updateSelected('textStyle', { ...textStyle, [key]: value });
  }

  propertyValue(key: string): string {
    const value = this.selected?.element[key];
    return value === undefined || value === null ? '' : String(value);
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
      : input instanceof HTMLInputElement && input.type === 'number'
        ? Number(input.value)
        : input.value;
    this.updateSelected(key, value);
  }

  onStyleChange(key: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.updateSelectedStyle(key, input.type === 'number' ? Number(input.value) : input.value);
  }

  onTextStyleChange(key: string, event: Event): void {
    const input = event.target as HTMLInputElement;
    this.updateSelectedTextStyle(key, input.type === 'number' ? Number(input.value) : input.value);
  }

  behaviorValue(type: string): string {
    const behaviors = this.selected?.element['behaviors'] as Array<Record<string, unknown>> | undefined;
    const behavior = behaviors?.find((item) => item['type'] === type)?.['behavior'];
    return behavior === undefined ? '' : String(behavior);
  }

  updateBehavior(type: string, event: Event): void {
    if (!this.selected) return;
    const value = (event.target as HTMLInputElement).value;
    const behaviors = (this.selected.element['behaviors'] as Array<Record<string, unknown>> | undefined || [])
      .filter((item) => item['type'] !== type);
    if (value) behaviors.push({ type, behavior: value });
    this.updateSelected('behaviors', behaviors);
  }

  setDiagramOption(key: 'name' | 'validationMode' | 'labelDisplay', event: Event): void {
    const value = (event.target as HTMLInputElement | HTMLSelectElement).value;
    if (key === 'name') this.diagramName = value;
    if (key === 'validationMode') this.validationMode = value;
    if (key === 'labelDisplay') this.labelDisplay = value;
    if (!this.diagram) return;
    const model = JSON.parse(this.diagram.saveDiagram()) as Record<string, Record<string, unknown>>;
    const stateMachineModel = model['umlStateMachineDiagramModel'];
    stateMachineModel[key] = value;
    this.diagram.umlStateMachineDiagramModel = stateMachineModel as never;
  }

  saveDiagram(): void {
    if (!this.diagram) return;
    this.serializedDiagram = this.diagram.saveDiagram();
    this.showJson = true;
    this.statusMessage = `Diagram JSON ready · ${this.serializedDiagram.length.toLocaleString()} characters`;
  }

  loadDiagram(): void {
    if (!this.diagram || !this.serializedDiagram.trim()) {
      this.statusMessage = 'Paste diagram JSON into the editor before loading';
      return;
    }
    try {
      this.diagram.loadDiagram(this.serializedDiagram);
      this.statusMessage = 'Diagram loaded from JSON';
      this.refreshSelection();
    } catch (error) {
      this.statusMessage = `Unable to load diagram: ${error instanceof Error ? error.message : String(error)}`;
    }
  }

  onJsonChange(event: Event): void {
    this.serializedDiagram = (event.target as HTMLTextAreaElement).value;
  }

  downloadDiagram(): void {
    if (!this.diagram) return;
    const blob = new Blob([this.diagram.saveDiagram()], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'media-player-state-machine.json';
    link.click();
    URL.revokeObjectURL(url);
    this.statusMessage = 'Diagram JSON downloaded';
  }

  exportDiagram(format: string): void {
    if (!this.diagram) return;
    const options: IExportOptions = {
      format: format as IExportOptions['format'],
      fileName: 'media-player-state-machine',
      mode: 'Download',
      region: 'Content'
    };
    this.diagram.exportDiagram(options);
    this.statusMessage = `Diagram exported as ${format}`;
  }

  printDiagram(): void {
    this.diagram?.print({ region: 'Content' } as never);
  }

  validateDiagram(): void {
    if (!this.diagram) return;
    const violations = this.diagram.validateStateMachine();
    this.statusMessage = violations.length
      ? `${violations.length} validation issue${violations.length === 1 ? '' : 's'} found`
      : 'Validation passed · no UML state-machine issues found';
  }

  applyLayout(): void {
    if (!this.diagram) return;
    const model = JSON.parse(this.diagram.saveDiagram()) as Record<string, unknown>;
    const stateMachineModel = model['umlStateMachineDiagramModel'] as Record<string, unknown>;
    stateMachineModel['layout'] = { enabled: true, type: 'Hierarchical' };
    for (const key of ['states', 'pseudostates']) {
      const elements = stateMachineModel[key] as Array<Record<string, unknown>> | undefined;
      elements?.forEach((element) => {
        delete element['offsetX'];
        delete element['offsetY'];
      });
    }
    this.diagram.umlStateMachineDiagramModel = stateMachineModel as never;
    this.diagram.fitToPage();
    this.statusMessage = 'Hierarchical layout applied';
  }

  resetDiagram(): void {
    if (!this.diagram) return;
    this.diagram.umlStateMachineDiagramModel = createStateMachineSample();
    this.diagram.fitToPage();
    this.selected = null;
    this.statusMessage = 'Sample diagram restored';
    this.refreshSelection();
  }

  zoomIn(): void {
    this.diagram?.zoomTo({ type: 'ZoomIn', zoomFactor: 0.2 });
  }

  zoomOut(): void {
    this.diagram?.zoomTo({ type: 'ZoomOut', zoomFactor: 0.2 });
  }

  private refreshSelection(): void {
    if (!this.diagram) return;
    const item = (this.diagram.selectedItems?.nodes?.[0] || this.diagram.selectedItems?.connectors?.[0]) as
      (NodeModel | ConnectorModel) & { addInfo?: Record<string, unknown> } | undefined;
    const info = item?.addInfo;
    const kind = info?.['umlStateMachine'];
    const id = info?.['modelId'];
    const type = kind as UmlStateMachineElementType | undefined;
    if (!type || typeof id !== 'string' || type === ('NoteAnchor' as UmlStateMachineElementType)) {
      this.selected = null;
      this.selectedLabel = 'Diagram settings';
      return;
    }
    const found = this.diagram.getStateMachineElement(type, id);
    this.selected = found
      ? { type, id, element: found.element as unknown as Record<string, unknown> }
      : null;
    this.selectedLabel = this.selected ? `${type} · ${id}` : 'Diagram settings';
  }
}
