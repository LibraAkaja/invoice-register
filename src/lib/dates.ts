export function today(): string {
    return new Date().toLocaleDateString("en-CA");
}

export function addDays(date: string, days: number): string {
    const d = new Date(date + "T00:00:00");
    d.setDate(d.getDate() + days);
    return d.toLocaleDateString("en-CA");
}