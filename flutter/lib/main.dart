import 'package:flutter/material.dart';
import 'package:provider/provider.dart';
import 'core/api_client.dart';
import 'core/auth_controller.dart';
import 'app.dart';

void main() {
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
