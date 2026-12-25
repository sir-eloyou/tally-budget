import 'package:flutter/material.dart';
import 'package:google_fonts/google_fonts.dart';
import 'package:provider/provider.dart';
import 'core/auth_controller.dart';
import 'screens/login_screen.dart';
import 'screens/setup_screen.dart';
import 'screens/home_screen.dart';

class TallyApp extends StatelessWidget {
  const TallyApp({super.key});

  @override
  Widget build(BuildContext context) {
    return MaterialApp(
      title: 'Tally',
      debugShowCheckedModeBanner: false,
      theme: ThemeData(
        useMaterial3: true,
        colorScheme: ColorScheme.fromSeed(
          seedColor: const Color(0xFF174D3A),
          primary: const Color(0xFF174D3A),
          secondary: const Color(0xFFC76542),
          surface: const Color(0xFFFDFBF5),
          background: const Color(0xFFF3EFE5),
        ),
        scaffoldBackgroundColor: const Color(0xFFF3EFE5),
        textTheme: GoogleFonts.manropeTextTheme().copyWith(
          headlineLarge: GoogleFonts.fraunces(color: const Color(0xFF0D3427)),
          headlineMedium: GoogleFonts.fraunces(color: const Color(0xFF0D3427)),
          headlineSmall: GoogleFonts.fraunces(color: const Color(0xFF0D3427)),
          titleLarge: GoogleFonts.fraunces(color: const Color(0xFF0D3427)),
        ),
      ),
      home: const _Root(),
    );
  }
}

class _Root extends StatefulWidget {
  const _Root();
  @override
  State<_Root> createState() => _RootState();
}

class _RootState extends State<_Root> {
  @override
  void initState() {
    super.initState();
    WidgetsBinding.instance.addPostFrameCallback((_) async {
      final auth = context.read<AuthController>();
      await auth.init();
      final needed = await auth.setupNeeded();
      if (needed && auth.user == null) {
        // show setup
      }
      setState(() {});
    });
  }

  @override
  Widget build(BuildContext context) {
    final auth = context.watch<AuthController>();
    if (auth.loading) {
      return const Scaffold(body: Center(child: CircularProgressIndicator()));
    }
    if (auth.user == null) {
      return FutureBuilder<bool>(
        future: auth.setupNeeded(),
        builder: (context, snap) {
          if (snap.connectionState != ConnectionState.done) {
            return const Scaffold(body: Center(child: CircularProgressIndicator()));
          }
          if (snap.data == true) return const SetupScreen();
          return const LoginScreen();
        },
      );
    }
    return const HomeScreen();
  }
}
