# State Machine Studio

An interactive showcase of the UML State Machine support in the Syncfusion Angular Diagram. It uses the
`Diagram`, `SymbolPalette` and `Overview` components with the `UmlStateMachine` module, and shows how to build a
complete, editable UML 2.5 state machine editor on top of the public API.

## What it shows

- **Three ready-made templates.** Switch between them from the top bar:
  - **Order lifecycle (e-commerce):** an orthogonal state with parallel warehouse and billing regions, a timer
    event, and a choice with a retry loop.
  - **Document approval (workflow):** fork and join bars around two parallel reviews, then a guarded choice.
  - **Media player (device):** a submachine state, parallel regions and a terminate pseudostate.
- **Simulate mode.** Fire events and watch the active states light up on the canvas, including parallel regions,
  joins that wait for every branch, and completion transitions. Simulation reads a copy of the model, so it never
  changes the diagram or its undo history.
- **Validation panel.** Checks the model against the UML rules (`validateStateMachine`). Click an issue to jump to
  the element.
- **Live event feed.** Shows the `stateMachineElementChange` and `stateMachineValidation` events as you edit.
- **Properties inspector.** Edit names, `entry`/`do`/`exit` behaviors, transition triggers, guards and effects,
  routing, dimensions, and colours. Every change goes through `updateStateMachineElement`, so it can be undone.
- **Internal transitions.** These are stored on their owning state and shown in its compartment, not as arrows
  between states. Changing an existing connector to `Internal` hides its arrow; the model record remains, but that
  connector no longer represents a valid internal transition.
- **Editing tools.** A searchable palette of state and pseudostate symbols; drawing transitions from the toolbar;
  adding and deleting states; undo and redo; a model JSON editor; opening saved diagrams; a minimap; zoom and fit.
- **Export.** PNG, SVG, the diagram JSON, and printing.

## Run locally

```sh
npm install
npm start
```

Open the URL printed by the Angular CLI.

Register your Syncfusion license key in `src/main.ts` to remove the trial banner.

## Verify

```sh
npm test -- --watch=false
npm run build
```

The tests check the palette contents, inspector controls and state dimensions, template validation, and simulator
behavior for parallel regions, completion transitions and joins.

## Project layout

| File | Purpose |
|---|---|
| `src/app/app.component.*` | The studio: top bar, palette, canvas, inspector and simulation panel. |
| `src/app/state-machine-templates.ts` | The three sample models and the colour scheme used for states. |
| `src/app/state-machine-simulator.ts` | A small read-only interpreter used by Simulate mode. |
