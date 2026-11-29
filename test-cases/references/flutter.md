# Flutter stack guide

Used by test-case-designer (levels, existing tests, dependencies) and test-code-writer (everything). **Project conventions always beat this guide** — these are fallbacks for when the project doesn't show a pattern.

## Tooling detection

- **Flutter command:** if the project root (or a parent) has `.fvmrc` or `.fvm/`, use `fvm flutter` / `fvm dart`; otherwise `flutter` / `dart`.
- **Monorepo (melos):** if there's a `melos.yaml`, run commands from the package directory that contains the target, not the repo root.
- **Code generation:** if the project uses `build_runner` (`freezed`, `json_serializable`, `mockito` `@GenerateMocks`, `injectable`) and a generated file the tests need is missing or stale, run `dart run build_runner build --delete-conflicting-outputs` in that package. Never hand-edit generated files.

## Levels and where tests live

| Level | Location | Package |
|---|---|---|
| unit | `test/` mirroring `lib/` (`lib/src/data/foo.dart` → `test/src/data/foo_test.dart`) | `flutter_test` (or `test` for pure Dart packages) |
| widget | same mirror under `test/` | `flutter_test` |
| e2e | `integration_test/` | `integration_test` (SDK) |

File names end in `_test.dart`. Find existing tests for a target by: mirrored path, `grep -rl "<ClassName>" test/ integration_test/`.

## Mocking and helpers

- Use whatever the project already has in `dev_dependencies`:
  - `mocktail` → `class MockOrderApi extends Mock implements OrderApi {}`; `when(() => api.get(any())).thenAnswer((_) async => ...)`; `registerFallbackValue(...)` in `setUpAll` for custom types used with `any()`.
  - `mockito` → `@GenerateMocks([OrderApi])` + `build_runner`; never mix with mocktail.
- **Neither installed** → designer lists `mocktail` under *Dependencies required*. Prefer hand-written fakes for small interfaces when that avoids a dependency.
- Look for existing helpers before writing new ones: `test/helpers/`, `test/utils/`, `pump_app.dart`, `fixtures/`, `test/mocks/`.

## State management patterns

- **flutter_bloc:** test blocs/cubits with `bloc_test` if installed (`blocTest<OrderCubit, OrderState>(..., build:, act:, expect:)`); otherwise listen to `cubit.stream` with `expectLater(cubit.stream, emitsInOrder([...]))`. In widget tests, provide a mock bloc via `BlocProvider.value` (`MockCubit` from `bloc_test` + `whenListen`).
- **Riverpod:** `ProviderContainer(overrides: [...])` for unit tests (dispose in `addTearDown`); `ProviderScope(overrides: [...], child: ...)` in widget tests.
- **Provider / GetIt / injectable:** register fakes in `setUp`, reset in `tearDown` (`GetIt.I.reset()`).

## Widget tests

- Wrap in what the widget needs: `MaterialApp` (or the project's app wrapper with theme, localization delegates, router). Reuse the project's `pumpApp` helper if there is one.
- Prefer finders by key or semantic text: `find.byKey(const Key('order_retry_button'))`, `find.text('...')`, `find.byType(...)`. Don't add keys to production code — if a widget can't be found without one, report it.
- `await tester.pumpAndSettle()` hangs on infinite animations (e.g. `CircularProgressIndicator`) — use `await tester.pump()` / `pump(const Duration(milliseconds: x))` when checking loading states.
- Scrolling lists: `await tester.scrollUntilVisible(finder, 200)`.
- Avoid golden tests unless the project already uses them.

## Skipping a test for a product bug

```dart
test('TC-ORDER-004: returns NetworkFailure on timeout', () async {
  ...
}, skip: 'BUG: TC-ORDER-004 returns ServerFailure instead of NetworkFailure');

// testWidgets' skip is a bool, so put the reason on the line above
// BUG: TC-ORDER-007 retry button stays visible while loading
testWidgets('TC-ORDER-007: hides retry button while loading', (tester) async {
  ...
}, skip: true);
```

## Commands

```bash
flutter test test/src/data/order_repository_test.dart            # one file
flutter test test/src/data/                                       # a folder (regression)
flutter test --name "TC-ORDER-004"                               # one case
flutter test --coverage test/src/data/order_repository_test.dart  # writes coverage/lcov.info
```

**Line coverage for one source file** from `coverage/lcov.info`:

```bash
awk -v f="lib/src/data/order_repository.dart" '
  /^SF:/ { m = index($0, f) > 0 }
  m && /^LF:/ { split($0, a, ":"); lf += a[2] }
  m && /^LH:/ { split($0, a, ":"); lh += a[2] }
  END { if (lf) printf "%.1f%% (%d/%d lines)\n", lh*100/lf, lh, lf; else print "no data" }
' coverage/lcov.info
```

`--coverage` needs no extra package. Don't commit `coverage/` (check `.gitignore`; if it isn't ignored, delete the generated `coverage/` folder after reading it and mention it in the report).

## E2E (integration_test)

- Requires a running device/simulator: check `flutter devices`. If no device is available, **don't boot one** — write the test and report `e2e-pending`.
- Structure: `IntegrationTestWidgetsFlutterBinding.ensureInitialized();` then `testWidgets(...)` that launches the app's entry point (often `app.main()` or a test-specific entry with fake backends if the project has one).
- Run: `flutter test integration_test/order_flow_test.dart -d <deviceId>`.
- `integration_test` comes from the SDK (`integration_test: sdk: flutter` in `dev_dependencies`); if missing, it's a dependency that needs approval like any other.

## Adding approved dev dependencies

```bash
flutter pub add --dev mocktail
```

Only packages the user approved in the document.
