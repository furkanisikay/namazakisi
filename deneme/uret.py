import plistlib, sys, uuid
U = str(uuid.uuid4()).upper()
B = 'com.furkanisikay.namazakisi'
k = {
 'WFWorkflowActions': [
  {'WFWorkflowActionIdentifier': B + '.GununAyetiGorseliIntent', 'WFWorkflowActionParameters': {
    'AppIntentDescriptor': {'BundleIdentifier': B, 'Name': 'Namaz Akışı', 'AppIntentIdentifier': 'GununAyetiGorseliIntent', 'TeamIdentifier': sys.argv[2] if len(sys.argv) > 2 else '0000000000'}, 'UUID': U}},
  {'WFWorkflowActionIdentifier': 'is.workflow.actions.wallpaper.set', 'WFWorkflowActionParameters': {
    'WFInput': {'Value': {'OutputUUID': U, 'Type': 'ActionOutput', 'OutputName': 'Günün ayeti görseli'}, 'WFSerializationType': 'WFTextTokenAttachment'},
    'WFWallpaperLocation': 'Lock Screen', 'WFWallpaperShowPreview': False, 'UUID': str(uuid.uuid4()).upper()}}],
 'WFWorkflowTriggers': [{'WFTriggerUUID': str(uuid.uuid4()).upper(), 'WFTriggerIdentifier': 'WFTimeOfDayTrigger', 'WFTriggerSerializedParameters': {'WFTimeComponents': {'hour': 7, 'minute': 0}}, 'WFTriggerMinimumClientVersion': '5114'}],
 'WFWorkflowClientVersion': '2607.1.3', 'WFWorkflowMinimumClientVersion': 900, 'WFWorkflowMinimumClientVersionString': '900',
 'WFWorkflowIcon': {'WFWorkflowIconStartColor': 4292093695, 'WFWorkflowIconGlyphNumber': 59511},
 'WFWorkflowImportQuestions': [], 'WFWorkflowInputContentItemClasses': [], 'WFWorkflowOutputContentItemClasses': [], 'WFWorkflowTypes': [], 'WFQuickActionSurfaces': [], 'WFWorkflowHasOutputFallback': False, 'WFWorkflowHasShortcutInputVariables': False}
plistlib.dump(k, open(sys.argv[1], 'wb'), fmt=plistlib.FMT_BINARY)
