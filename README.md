# UML State Machine Studio

An interactive showcase for the UML State Machine feature in Syncfusion Diagram. The sample uses the native `Diagram` and `SymbolPalette` APIs, injects the `UmlStateMachine` module, and does not rely on UML-specific Angular directives.

## Run locally

```sh
npm install
npm start
```

Open the local URL printed by Angular CLI. Use the symbol palette to add UML state-machine elements, the transition tool to connect them, and the properties panel to edit labels, behavior, connector routing, and appearance.

The toolbar also provides undo/redo, validation, hierarchical layout, JSON save/load/download, image export, printing, zoom, and reset. The default media-player model demonstrates an orthogonal state with parallel regions, a submachine, guarded transitions, pseudostates, and a note.

## Verify

```sh
npm test -- --watch=false
npm run build
```
