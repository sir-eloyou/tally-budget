import 'package:flutter_secure_storage/flutter_secure_storage.dart';
import 'package:lucide_icons_flutter/lucide_icons.dart';
import 'package:material_ui/material_ui.dart';

import 'api.dart';
import 'ui.dart';
import 'home.dart';

void main() {
  LucideIcons.forceCompileTimeTreeShaking();
  runApp(const Tally());
}

class Tally extends StatefulWidget {
  const Tally({super.key});
  @override
  State<Tally> createState() => _TallyState();
}

class _TallyState extends State<Tally> {
  final api = Api();
  final navigator = GlobalKey<NavigatorState>();
  final storage = const FlutterSecureStorage();
  static final key = 'tally.session.${Api.origin}';
  Json? me;
  bool loading = true;
  String? warning;

  @override
  void initState() {
    super.initState();
    api.onExpired = () => signOut(expired: true);
    restore();
  }

  @override
  void dispose() {
    api.dispose();
    super.dispose();
  }

  Future<void> restore() async {
    try {
      final saved = await storage.read(key: key);
      if (saved != null && saved.isNotEmpty) {
        api.token = saved;
        me = await api.request('me');
      } else if (Api.demo && saved == null) {
        await login('bishopric@local.test', 'password123');
      }
    } catch (e) {
      api.token = null;
      warning = '$e';
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  Future<void> login(String email, String password) async {
    final result = await api.request(
      'mobile/auth/login',
      method: 'POST',
      body: {'email': email.trim().toLowerCase(), 'password': password},
    );
    api.token = result['token'];
    try {
      final account = await api.request('me');
      await storage.write(key: key, value: api.token);
      if (mounted) {
        setState(() {
          me = account;
          warning = null;
        });
      }
    } catch (_) {
      api.token = null;
      rethrow;
    }
  }

  Future<void> signOut({bool expired = false}) async {
    navigator.currentState?.popUntil((route) => route.isFirst);
    setState(() {
      loading = true;
      me = null;
      warning = expired ? 'Your session expired. Sign in again.' : null;
    });
    try {
      final logout = expired
          ? null
          : api.request('mobile/auth/logout', method: 'POST');
      api.token = null;
      await Future.wait([storage.write(key: key, value: ''), ?logout]);
    } catch (_) {
      warning = 'Could not confirm sign-out. Check your connection and clear site data on shared devices.';
    } finally {
      if (mounted) setState(() => loading = false);
    }
  }

  @override
  Widget build(BuildContext context) => MaterialApp(
    navigatorKey: navigator,
    title: 'Tally Budget',
    debugShowCheckedModeBanner: false,
    theme: theme(),
    home: loading
        ? const Scaffold(body: spinner)
        : me == null
        ? SignIn(login, warning)
        : Home(api: api, account: me!, signOut: signOut),
  );
}

class SignIn extends StatefulWidget {
  final Future<void> Function(String, String) login;
  final String? warning;
  const SignIn(this.login, this.warning, {super.key});
  @override
  State<SignIn> createState() => _SignInState();
}

class _SignInState extends State<SignIn> {
  final email = TextEditingController(), password = TextEditingController();
  late String? error = widget.warning;
  bool busy = false, obscure = true;
  @override
  void dispose() {
    email.dispose();
    password.dispose();
    super.dispose();
  }

  Future<void> submit() async {
    if (busy) return;
    setState(() {
      busy = true;
      error = null;
    });
    try {
      await widget.login(email.text, password.text);
    } catch (e) {
      if (mounted) {
        setState(() {
          busy = false;
          error = '$e';
        });
      }
    }
  }

  @override
  Widget build(BuildContext context) => Scaffold(
    body: SafeArea(
      child: Center(
        child: SingleChildScrollView(
          padding: const EdgeInsets.all(16),
          child: Container(
            constraints: const BoxConstraints(maxWidth: 448),
            decoration: panelDecoration,
            clipBehavior: Clip.antiAlias,
            child: Column(
              mainAxisSize: MainAxisSize.min,
              children: [
                Image.asset(
                  'assets/chapel.webp',
                  width: 448,
                  fit: BoxFit.cover,
                ),
                Padding(
                  padding: const EdgeInsets.all(28),
                  child: AutofillGroup(
                    child: Column(
                      crossAxisAlignment: CrossAxisAlignment.stretch,
                      children: [
                        const Brand(),
                        gap(26),
                        Text(
                          'Welcome back',
                          style: heading.copyWith(fontSize: 26),
                        ),
                        gap(6),
                        const Text(
                          'Sign in to your ward account.',
                          style: small,
                        ),
                        gap(24),
                        TextField(
                          controller: email,
                          keyboardType: TextInputType.emailAddress,
                          textInputAction: TextInputAction.next,
                          autofillHints: const [AutofillHints.username],
                          decoration: const InputDecoration(
                            labelText: 'Email address',
                          ),
                        ),
                        gap(16),
                        TextField(
                          controller: password,
                          obscureText: obscure,
                          onSubmitted: (_) => submit(),
                          autofillHints: const [AutofillHints.password],
                          decoration: InputDecoration(
                            labelText: 'Password',
                            suffixIcon: IconButton(
                              tooltip: obscure
                                  ? 'Show password'
                                  : 'Hide password',
                              icon: Icon(
                                obscure ? LucideIcons.eye : LucideIcons.eyeOff,
                              ),
                              onPressed: () =>
                                  setState(() => obscure = !obscure),
                            ),
                          ),
                        ),
                        if (error != null) ...[
                          gap(14),
                          Text(error!, style: const TextStyle(color: danger)),
                        ],
                        gap(20),
                        FilledButton(
                          onPressed: busy ? null : submit,
                          child: Text(busy ? 'Signing in…' : 'Sign in'),
                        ),
                        if (Api.demo) ...[
                          gap(18),
                          const Text(
                            'Local demo · Choose a role to fill in the form',
                            style: small,
                          ),
                          Wrap(
                            children: [
                              for (final role in roles.keys)
                                TextButton(
                                  onPressed: () {
                                    email.text = '$role@local.test';
                                    password.text = 'password123';
                                  },
                                  child: Text(roles[role]!),
                                ),
                            ],
                          ),
                        ],
                      ],
                    ),
                  ),
                ),
              ],
            ),
          ),
        ),
      ),
    ),
  );
}
