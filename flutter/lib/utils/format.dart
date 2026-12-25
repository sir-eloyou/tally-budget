import 'package:intl/intl.dart';
import 'currency.dart';

String formatCurrency(int cents, String currencyCode) {
  final meta = getCurrency(currencyCode);
  final value = cents.abs() / 100.0;
  final fmt = NumberFormat.decimalPatternDigits(locale: 'en_US', decimalDigits: meta.decimals);
  final numStr = fmt.format(value);
  final last = meta.symbol.isNotEmpty ? meta.symbol.substring(meta.symbol.length - 1) : '';
  final gap = RegExp(r'[\t\u00A0\u202F\u2009\u200A\u200B]').hasMatch(last) ? '' : ' ';
  final sign = cents < 0 ? '-' : '';
  return '$sign${meta.symbol}$gap$numStr';
}

String formatDate(String dateStr) {
  try {
    final d = DateTime.parse('${dateStr}T00:00:00Z');
    return DateFormat('MMM d, yyyy').format(d.toUtc());
  } catch (_) {
    return dateStr;
  }
}

String formatDateRange(String startDate, String? endDate) {
  if (endDate == null || endDate.isEmpty) return 'From ${formatDate(startDate)}';
  return '${formatDate(startDate)} – ${formatDate(endDate)}';
}

String formatDateTime(String iso) {
  try {
    final d = DateTime.parse(iso);
    return DateFormat('MMM d, h:mm a').format(d.toLocal());
  } catch (_) {
    return iso;
  }
}

String todayIsoMst() {
  final now = DateTime.now().toUtc();
  final denver = now.subtract(const Duration(hours: 7));
  final y = denver.year;
  final m = denver.month.toString().padLeft(2, '0');
  final d = denver.day.toString().padLeft(2, '0');
  return '$y-$m-$d';
}
