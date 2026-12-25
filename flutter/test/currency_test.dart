import 'package:flutter_test/flutter_test.dart';
import 'package:tally_budget/utils/format.dart';

void main() {
  test('format USD', () {
    expect(formatCurrency(15300, 'USD'), '\$153.00');
  });
  test('format PHP', () {
    expect(formatCurrency(1000, 'PHP'), '₱10.00');
  });
  test('format JPY no decimals', () {
    expect(formatCurrency(123456, 'JPY'), '¥1,235');
  });
  test('todayIsoMst format', () {
    final s = todayIsoMst();
    expect(RegExp(r'^\d{4}-\d{2}-\d{2}$').hasMatch(s), true);
  });
}
