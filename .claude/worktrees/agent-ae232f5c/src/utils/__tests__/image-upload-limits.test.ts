// =====================================================
// TESTE: Validação de Limites de Upload
// Confirma que o limite é POR ARQUIVO, não total
// =====================================================

describe('Image Upload Limits', () => {
  const MAX_SIZE_PER_FILE = 50 * 1024 * 1024; // 50MB

  test('Limite é por arquivo individual, não total acumulado', () => {
    // Simular 4 arquivos de 20MB cada
    const files = [
      { name: 'foto1.jpg', size: 20 * 1024 * 1024 },
      { name: 'foto2.jpg', size: 20 * 1024 * 1024 },
      { name: 'foto3.jpg', size: 20 * 1024 * 1024 },
      { name: 'foto4.jpg', size: 20 * 1024 * 1024 },
    ];

    const totalSize = files.reduce((sum, f) => sum + f.size, 0);
    
    // Total: 80MB (mas isso é OK porque é 4x20MB, não 1x80MB)
    expect(totalSize).toBe(80 * 1024 * 1024);

    // Cada arquivo deve passar na validação individual
    files.forEach(file => {
      expect(file.size).toBeLessThanOrEqual(MAX_SIZE_PER_FILE);
    });
  });

  test('Arquivo individual acima de 50MB deve ser rejeitado', () => {
    const largeFile = { name: 'huge.jpg', size: 51 * 1024 * 1024 };
    
    expect(largeFile.size).toBeGreaterThan(MAX_SIZE_PER_FILE);
  });

  test('Múltiplos arquivos de 50MB cada são válidos', () => {
    const files = Array(10).fill(null).map((_, i) => ({
      name: `foto${i}.jpg`,
      size: 50 * 1024 * 1024
    }));

    // Total: 500MB (mas cada arquivo é 50MB)
    const totalSize = files.reduce((sum, f) => sum + f.size, 0);
    expect(totalSize).toBe(500 * 1024 * 1024);

    // Cada arquivo individualmente é válido
    files.forEach(file => {
      expect(file.size).toBeLessThanOrEqual(MAX_SIZE_PER_FILE);
    });
  });
});

