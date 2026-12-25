import 'dart:convert';
import 'package:http/http.dart' as http;
import 'package:shared_preferences/shared_preferences.dart';

class ApiResponse {
  final int statusCode;
  final String body;
  final Map<String, String> headers;
  ApiResponse(this.statusCode, this.body, this.headers);
  bool get ok => statusCode >= 200 && statusCode < 300;
  dynamic json() => body.isEmpty ? null : jsonDecode(body);
}

class ApiClient {
  static const base = 'https://protect-church-funds.vercel.app';
  String? _token;

  Future<void> load() async {
    final prefs = await SharedPreferences.getInstance();
    _token = prefs.getString('session_token');
  }

  Future<void> _saveToken(String? t) async {
    _token = t;
    final prefs = await SharedPreferences.getInstance();
    if (t == null) {
      await prefs.remove('session_token');
    } else {
      await prefs.setString('session_token', t);
    }
  }

  String? get token => _token;

  Map<String, String> _headers({Map<String, String>? extra}) {
    final h = <String, String>{'Accept': 'application/json'};
    if (_token != null) h['Cookie'] = 'tally_session=$_token';
    if (extra != null) h.addAll(extra);
    return h;
  }

  void _captureCookie(http.Response r) {
    final sc = r.headers['set-cookie'];
    if (sc == null) return;
    final m = RegExp(r'tally_session=([^;]+)').firstMatch(sc);
    if (m != null) {
      _saveToken(m.group(1));
    }
  }

  Future<ApiResponse> get(String path) async {
    final r = await http.get(Uri.parse('$base$path'), headers: _headers());
    _captureCookie(r);
    return ApiResponse(r.statusCode, r.body, r.headers);
  }

  Future<ApiResponse> post(String path, {Object? body}) async {
    final r = await http.post(
      Uri.parse('$base$path'),
      headers: _headers(extra: {'Content-Type': 'application/json'}),
      body: body == null ? null : jsonEncode(body),
    );
    _captureCookie(r);
    return ApiResponse(r.statusCode, r.body, r.headers);
  }

  Future<ApiResponse> put(String path, {Object? body}) async {
    final r = await http.put(
      Uri.parse('$base$path'),
      headers: _headers(extra: {'Content-Type': 'application/json'}),
      body: body == null ? null : jsonEncode(body),
    );
    _captureCookie(r);
    return ApiResponse(r.statusCode, r.body, r.headers);
  }

  Future<ApiResponse> patch(String path, {Object? body}) async {
    final r = await http.patch(
      Uri.parse('$base$path'),
      headers: _headers(extra: {'Content-Type': 'application/json'}),
      body: body == null ? null : jsonEncode(body),
    );
    _captureCookie(r);
    return ApiResponse(r.statusCode, r.body, r.headers);
  }

  Future<ApiResponse> delete(String path) async {
    final r = await http.delete(Uri.parse('$base$path'), headers: _headers());
    _captureCookie(r);
    return ApiResponse(r.statusCode, r.body, r.headers);
  }

  Future<ApiResponse> postMultipart(String path, Map<String, String> fields, String filePath, String fileField) async {
    final req = http.MultipartRequest('POST', Uri.parse('$base$path'));
    req.headers.addAll(_headers());
    fields.forEach((k, v) => req.fields[k] = v);
    req.files.add(await http.MultipartFile.fromPath(fileField, filePath));
    final streamed = await req.send();
    final r = await http.Response.fromStream(streamed);
    _captureCookie(r);
    return ApiResponse(r.statusCode, r.body, r.headers);
  }

  Future<ApiResponse> postMultipartBytes(String path, Map<String, String> fields, List<int> bytes, String filename, String mime) async {
    final req = http.MultipartRequest('POST', Uri.parse('$base$path'));
    req.headers.addAll(_headers());
    fields.forEach((k, v) => req.fields[k] = v);
    req.files.add(http.MultipartFile.fromBytes('receipt', bytes, filename: filename));
    final streamed = await req.send();
    final r = await http.Response.fromStream(streamed);
    _captureCookie(r);
    return ApiResponse(r.statusCode, r.body, r.headers);
  }

  Future<void> logout() async {
    await _saveToken(null);
  }
}
