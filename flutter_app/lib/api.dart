import 'dart:async';
import 'dart:convert';
import 'dart:typed_data';

import 'package:file_selector/file_selector.dart';
import 'package:http/http.dart' as http;
import 'package:intl/intl.dart';

typedef Json = Map<String, dynamic>;
List<Json> rows(dynamic data) => (data as List).cast<Json>();

const organizations = [
  'Relief Society',
  'Elders Quorum',
  'Young Women',
  'Young Men',
  'Primary',
  'Sunday School',
];
const roles = {
  'bishopric': 'Bishopric',
  'clerk': 'Ward clerk',
  'leader': 'Organization leader',
  'member': 'Member',
};
const statuses = {
  'approved': 'Approved',
  'planned': 'Pending',
  'closed': 'Closed',
};
const symbols = {
  'PHP': '₱',
  'USD': r'$',
  'CAD': r'CA$',
  'MXN': r'MX$',
  'BRL': r'R$',
  'GBP': '£',
  'EUR': '€',
  'CHF': 'CHF ',
  'SEK': 'kr ',
  'PLN': 'zł ',
  'ZAR': 'R',
  'GHS': 'GH₵',
  'NGN': '₦',
  'KES': 'KSh ',
  'AUD': r'A$',
  'NZD': r'NZ$',
  'JPY': '¥',
  'KRW': '₩',
  'INR': '₹',
  'TWD': r'NT$',
  'HKD': r'HK$',
  'SGD': r'S$',
  'CNY': 'CN¥',
};
String money(int cents, String currency, {bool compact = false}) {
  final format = NumberFormat(
    compact && cents % 100 == 0 ? '#,##0' : '#,##0.00',
    'en_US',
  );
  return '${cents < 0 ? '−' : ''}${symbols[currency] ?? '$currency '}${format.format(cents.abs() / 100)}';
}

String day(String value) =>
    DateFormat('MMM d, yyyy', 'en_US').format(DateTime.parse(value));
String iso(DateTime date) => DateFormat('yyyy-MM-dd', 'en_US').format(date);

class Activity {
  final String id, name, description, category, startDate, status, currency;
  final String? endDate;
  final int? budget;
  final int spent, pending;
  Activity(Json json)
    : id = json['id'],
      name = json['name'],
      description = json['description'],
      category = json['category'],
      startDate = json['startDate'],
      endDate = json['endDate'],
      status = json['status'],
      currency = json['currency'] ?? '',
      budget = json['budgetCents'],
      spent = json['spentCents'] ?? 0,
      pending = json['pendingCents'] ?? 0;
  int get year => int.parse(startDate.substring(0, 4));
  double get used => (budget ?? 0) > 0 ? spent / budget! : 0;
}

class Totals {
  final int budget, spent, pending;
  Totals.forCurrency(List<Activity> list, String code)
    : this._(list.where((a) => a.currency == code));
  Totals._(Iterable<Activity> group)
    : budget = group.fold(0, (sum, a) => sum + (a.budget ?? 0)),
      spent = group.fold(0, (sum, a) => sum + a.spent),
      pending = group.fold(0, (sum, a) => sum + a.pending);
  int get remaining => budget - spent;
  double get fraction => budget == 0 ? 0 : spent / budget;
}

class ApiError implements Exception {
  final String message;
  const ApiError(this.message);
  @override
  String toString() => message;
}

class Api {
  static const _endpoint = String.fromEnvironment(
    'API_URL',
    defaultValue: 'http://127.0.0.1:3000',
  );
  static final origin = _endpoint == 'same-origin' ? Uri.base.origin : _endpoint;
  static const demo =
      bool.fromEnvironment('LOCAL_DEMO') && _endpoint == 'http://127.0.0.1:3000';
  String? token;
  void Function()? onExpired;
  final _client = http.Client();
  void dispose() => _client.close();

  Future<http.Response> _send(http.BaseRequest request) async {
    final session = token;
    if (session != null) request.headers['Authorization'] = 'Bearer $session';
    try {
      final response = await _client
          .send(request)
          .then(http.Response.fromStream)
          .timeout(const Duration(seconds: 30));
      if (response.statusCode == 401 && session != null && session == token) {
        onExpired?.call();
      }
      if (response.statusCode < 200 || response.statusCode >= 300) {
        String? message;
        try {
          message = jsonDecode(utf8.decode(response.bodyBytes))['error'];
        } on FormatException {
          /* Non-JSON gateway error. */
        }
        throw ApiError(
          message ??
              'Request failed (${response.statusCode}). Please try again.',
        );
      }
      return response;
    } on TimeoutException {
      throw const ApiError(
        'The server took too long. Refresh before retrying.',
      );
    } on http.ClientException {
      throw const ApiError(
        'Could not reach Tally Budget. Check your connection and try again.',
      );
    }
  }

  Future<Json> request(
    String path, {
    String method = 'GET',
    Json? body,
    XFile? receipt,
  }) async {
    final uri = Uri.parse('$origin/api/$path');
    final http.BaseRequest request;
    if (receipt != null) {
      if (await receipt.length() > 8 * 1024 * 1024) {
        throw const ApiError('Choose a receipt up to 8 MB.');
      }
      request = http.MultipartRequest('POST', uri)
        ..fields.addAll(body!.cast<String, String>())
        ..files.add(
          http.MultipartFile.fromBytes(
            'receipt',
            await receipt.readAsBytes(),
            filename: receipt.name,
          ),
        );
    } else {
      final req = http.Request(method, uri);
      if (body != null) {
        req.headers['Content-Type'] = 'application/json';
        req.bodyBytes = utf8.encode(jsonEncode(body));
      }
      request = req;
    }
    final response = await _send(request);
    return jsonDecode(utf8.decode(response.bodyBytes)) as Json;
  }

  Future<Uint8List> receipt(String id) async =>
      (await _send(http.Request('GET', Uri.parse('$origin/api/receipts/$id'))))
          .bodyBytes;
}
