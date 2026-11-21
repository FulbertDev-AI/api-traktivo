const toCsv = require('../src/utils/csv');

describe('CSV export serialization', () => {
    test('escapes delimiters and quotes and neutralizes spreadsheet formulas', () => {
        expect(toCsv(['Nom', 'Valeur'], [['A "B"', '=1+1']])).toBe(
            '"Nom","Valeur"\r\n"A ""B""","\'=1+1"'
        );
    });
});
