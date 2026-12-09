import { describe, expect, it } from 'vitest';
import { berechtigungEntscheiden, externesSchema, externesSchemaGesperrt } from '../../src/main/berechtigung';

describe('berechtigungEntscheiden', () => {
  it('erlaubt nur Vollbild und das Schreiben in die Zwischenablage', () => {
    expect(berechtigungEntscheiden('fullscreen')).toBe('erlauben');
    expect(berechtigungEntscheiden('clipboard-sanitized-write')).toBe('erlauben');
  });
  it('fragt beim Öffnen externer Programme nach', () => {
    expect(berechtigungEntscheiden('openExternal')).toBe('fragen');
  });
  it('lehnt alles andere ab, auch Unbekanntes', () => {
    for (const p of ['media', 'notifications', 'geolocation', 'clipboard-read', 'display-capture', 'midi', 'usb', 'unknown', '', 'neu-in-chromium']) {
      expect(berechtigungEntscheiden(p)).toBe('ablehnen');
    }
  });
});

describe('externesSchema', () => {
  it('liefert nur das Schema, nie Pfad oder Query', () => {
    expect(externesSchema('mailto:a@example.invalid?subject=geheim')).toBe('mailto');
    expect(externesSchema('msteams://teams.example.invalid/l/meetup?token=x')).toBe('msteams');
  });
  it('liefert null bei ungültiger Adresse', () => {
    expect(externesSchema('kein schema')).toBeNull();
    expect(externesSchema(undefined)).toBeNull();
  });
});

describe('externesSchemaGesperrt', () => {
  it('sperrt Datei-, Netzwerkfreigabe-, Such- und Diagnose-Schemata ohne Rückfrage', () => {
    for (const s of ['file', 'smb', 'search-ms', 'ms-msdt']) expect(externesSchemaGesperrt(s)).toBe(true);
  });
  it('erkennt gesperrte Schemata aus einer Adresse unabhängig von der Schreibweise', () => {
    expect(externesSchemaGesperrt(externesSchema('SEARCH-MS:query=x&crumb=location:\\\\h\\s')!)).toBe(true);
    expect(externesSchemaGesperrt(externesSchema('File:///C:/Windows/System32/calc.exe')!)).toBe(true);
  });
  it('lässt übliche Programme zur Rückfrage durch', () => {
    for (const s of ['mailto', 'msteams', 'tel', 'ms-word']) expect(externesSchemaGesperrt(s)).toBe(false);
  });
});
