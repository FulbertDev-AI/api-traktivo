function csvCell(value) {
    let text = value == null
        ? ''
        : Array.isArray(value)
            ? value.join(', ')
            : value instanceof Date
                ? value.toISOString()
                : String(value);

    if (typeof value === 'string' && /^[\t\r ]*[=+\-@]/.test(text)) {
        text = `'${text}`;
    }
    return `"${text.replace(/"/g, '""')}"`;
}

module.exports = (headers, rows) => [headers, ...rows]
    .map((row) => row.map(csvCell).join(','))
    .join('\r\n');
