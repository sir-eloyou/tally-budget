import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import 'core/api_client.dart';
import 'core/auth_controller.dart';
import 'app.dart';

void main() {
  // Avoid crashing if a font cannot be fetched at runtime; fall back to system font.
  GoogleFonts.config.allowRuntimeFetching = false;
  ErrorWidget.builder = (details) => Material(
        child: Center(child: Text('Error: ${details.exception}', textAlign: TextAlign.center)),
      );
  FlutterError.onError = (details) {
    FlutterError.presentError(details);
  };
  final api = ApiClient();
  final auth = AuthController(api);
  runApp(
    MultiProvider(
      providers: [
        Provider<ApiClient>.value(value: api),
        ChangeNotifierProvider<AuthController>.value(value: auth),
      ],
      child: const TallyApp(),
    ),
  );
}
