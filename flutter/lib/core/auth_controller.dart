import 'package:flutter/foundation.dart';
import '../models/models.dart';
import 'api_client.dart';

class AuthController extends ChangeNotifier {
  final ApiClient api;
  PublicUser? user;
  Ward? ward;
  bool loading = true;
  String? error;

  AuthController(this.api);

  Future<void> init() async {
    await api.load();
    try {
      final r = await api.get('/api/auth/me');
      if (r.ok) {
        final j = r.json() as Map<String, dynamic>;
        user = PublicUser.fromJson(j['user'] as Map<String, dynamic>);
        if (j['ward'] != null) ward = Ward.fromJson(j['ward'] as Map<String, dynamic>);
      }
    } catch (_) {}
    loading = false;
    notifyListeners();
  }

  Future<bool> login(String email, String password) async {
    error = null;
    final r = await api.post('/api/auth/login', body: {'email': email, 'password': password});
    if (r.ok) {
      final j = r.json() as Map<String, dynamic>;
      user = PublicUser.fromJson(j['user'] as Map<String, dynamic>);
      notifyListeners();
      final w = await api.get('/api/auth/me');
      if (w.ok) {
        final jw = w.json() as Map<String, dynamic>;
        if (jw['ward'] != null) ward = Ward.fromJson(jw['ward'] as Map<String, dynamic>);
      }
      return true;
    }
    try {
      error = (r.json() as Map)['error'] as String?;
    } catch (_) {
      error = 'Sign in failed.';
    }
    notifyListeners();
    return false;
  }

  Future<bool> setup(String wardName, String name, String email, String password, String role) async {
    error = null;
    final r = await api.post('/api/setup', body: {
      'wardName': wardName,
      'name': name,
      'email': email,
      'password': password,
      'role': role,
    });
    if (r.ok) {
      final j = r.json() as Map<String, dynamic>;
      user = PublicUser.fromJson(j['user'] as Map<String, dynamic>);
      notifyListeners();
      return true;
    }
    try {
      error = (r.json() as Map)['error'] as String?;
    } catch (_) {
      error = 'Setup failed.';
    }
    notifyListeners();
    return false;
  }

  Future<void> logout() async {
    try {
      await api.post('/api/auth/logout');
    } catch (_) {}
    await api.logout();
    user = null;
    ward = null;
    notifyListeners();
  }

  Future<bool> setupNeeded() async {
    try {
      final r = await api.get('/api/setup');
      if (r.ok) {
        final j = r.json() as Map<String, dynamic>;
        return (j['setupNeeded'] ?? false) as bool;
      }
    } catch (_) {}
    return false;
  }
}
