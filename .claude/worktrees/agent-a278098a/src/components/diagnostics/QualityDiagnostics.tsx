// =====================================================
// COMPONENTE DE DIAGNÓSTICO DE QUALIDADE
// Testa queries de qualidade de forma isolada
// =====================================================

import React, { useState } from 'react';
import { supabase } from '@lib/supabase';
import s from './QualityDiagnostics.module.css';

interface TestResult {
  testName: string;
  success: boolean;
  data: any;
  error: any;
  duration: number;
}

export const QualityDiagnostics: React.FC = () => {
  // const { user } = useAuthSupabase(); // Not used currently
  const [productId, setProductId] = useState<string>('02c9e8dd-7815-4b67-b73c-cb3749a12c83');
  const [isRunning, setIsRunning] = useState(false);
  const [results, setResults] = useState<TestResult[]>([]);
  const [sessionInfo, setSessionInfo] = useState<any>(null);

  const checkSession = async () => {
    const { data: { session }, error } = await supabase.auth.getSession();
    setSessionInfo({
      hasSession: !!session,
      userId: session?.user?.id,
      email: session?.user?.email,
      hasAccessToken: !!session?.access_token,
      accessTokenLength: session?.access_token?.length || 0,
      error: error
    });
    return session;
  };

  const runDiagnostics = async () => {
    setIsRunning(true);
    setResults([]);
    const allResults: TestResult[] = [];

    try {
      // 1. Verificar sessão
      console.log('🔍 [Diagnostics] Verificando sessão...');
      const startTime = Date.now();
      const session = await checkSession();
      const duration = Date.now() - startTime;
      
      allResults.push({
        testName: '1. Verificação de Sessão',
        success: !!session,
        data: sessionInfo,
        error: null,
        duration
      });

      if (!session) {
        allResults.push({
          testName: '❌ ERRO: Sem sessão autenticada',
          success: false,
          data: null,
          error: 'Usuário não autenticado. Faça login primeiro.',
          duration: 0
        });
        setResults(allResults);
        setIsRunning(false);
        return;
      }

      // 2. TESTE: Query simples de product_quality
      console.log('🔍 [Diagnostics] TESTE 1: Query simples de product_quality...');
      const test1Start = Date.now();
      const { data: qualitySimple, error: qualitySimpleError } = await supabase
        .from('product_quality')
        .select('id, product_id, fabric_id, grammage_weight, grammage_unit')
        .eq('product_id', productId);
      const test1Duration = Date.now() - test1Start;

      allResults.push({
        testName: '2. Query Simples (product_quality)',
        success: !qualitySimpleError && !!qualitySimple && qualitySimple.length > 0,
        data: {
          hasData: !!qualitySimple,
          dataLength: Array.isArray(qualitySimple) ? qualitySimple.length : 'N/A',
          data: qualitySimple
        },
        error: qualitySimpleError ? {
          code: qualitySimpleError.code,
          message: qualitySimpleError.message,
          details: qualitySimpleError.details,
          hint: qualitySimpleError.hint
        } : null,
        duration: test1Duration
      });

      if (qualitySimpleError || !qualitySimple || qualitySimple.length === 0) {
        allResults.push({
          testName: '❌ TESTE 1 FALHOU',
          success: false,
          data: null,
          error: 'Não foi possível buscar dados básicos de product_quality',
          duration: 0
        });
        setResults(allResults);
        setIsRunning(false);
        return;
      }

      const qualityId = qualitySimple[0].id;
      console.log('✅ [Diagnostics] TESTE 1 SUCESSO! qualityId:', qualityId);

      // 3. TESTE: Query com relacionamentos
      console.log('🔍 [Diagnostics] TESTE 2: Query com relacionamentos...');
      const test2Start = Date.now();
      const { data: qualityMain, error: qualityMainError } = await supabase
        .from('product_quality')
        .select(`
          id,
          product_id,
          quality_level_id,
          fabric_id,
          grammage_weight,
          grammage_unit,
          quality_levels:quality_level_id(
            id,
            name,
            display_name
          ),
          fabric_matrix:fabric_id(
            id,
            name,
            display_name
          )
        `)
        .eq('product_id', productId)
        .maybeSingle();
      const test2Duration = Date.now() - test2Start;

      allResults.push({
        testName: '3. Query com Relacionamentos',
        success: !qualityMainError && !!qualityMain,
        data: qualityMain,
        error: qualityMainError ? {
          code: qualityMainError.code,
          message: qualityMainError.message,
          details: qualityMainError.details,
          hint: qualityMainError.hint
        } : null,
        duration: test2Duration
      });

      // 4. TESTE: Query de finishing
      console.log('🔍 [Diagnostics] TESTE 3: Buscando finishing...');
      const test3Start = Date.now();
      const { data: finishingData, error: finishingError } = await supabase
        .from('product_quality_finishing')
        .select('id, finishing_id, product_quality_id')
        .eq('product_quality_id', qualityId);
      const test3Duration = Date.now() - test3Start;

      allResults.push({
        testName: '4. Query Finishing',
        success: !finishingError,
        data: {
          hasData: !!finishingData,
          dataLength: Array.isArray(finishingData) ? finishingData.length : 'N/A',
          data: finishingData
        },
        error: finishingError ? {
          code: finishingError.code,
          message: finishingError.message,
          details: finishingError.details,
          hint: finishingError.hint
        } : null,
        duration: test3Duration
      });

      // 5. TESTE: Query de performance
      console.log('🔍 [Diagnostics] TESTE 4: Buscando performance...');
      const test4Start = Date.now();
      const { data: performanceData, error: performanceError } = await supabase
        .from('product_quality_performance')
        .select('id, performance_id, product_quality_id')
        .eq('product_quality_id', qualityId);
      const test4Duration = Date.now() - test4Start;

      allResults.push({
        testName: '5. Query Performance',
        success: !performanceError,
        data: {
          hasData: !!performanceData,
          dataLength: Array.isArray(performanceData) ? performanceData.length : 'N/A',
          data: performanceData
        },
        error: performanceError ? {
          code: performanceError.code,
          message: performanceError.message,
          details: performanceError.details,
          hint: performanceError.hint
        } : null,
        duration: test4Duration
      });

      // 6. TESTE: Query de construction
      console.log('🔍 [Diagnostics] TESTE 5: Buscando construction...');
      const test5Start = Date.now();
      const { data: constructionData, error: constructionError } = await supabase
        .from('product_quality_construction')
        .select('id, construction_id, product_quality_id')
        .eq('product_quality_id', qualityId);
      const test5Duration = Date.now() - test5Start;

      allResults.push({
        testName: '6. Query Construction',
        success: !constructionError,
        data: {
          hasData: !!constructionData,
          dataLength: Array.isArray(constructionData) ? constructionData.length : 'N/A',
          data: constructionData
        },
        error: constructionError ? {
          code: constructionError.code,
          message: constructionError.message,
          details: constructionError.details,
          hint: constructionError.hint
        } : null,
        duration: test5Duration
      });

      // 7. TESTE: Montar objeto completo
      console.log('🔍 [Diagnostics] TESTE 6: Montando objeto completo...');
      const test6Start = Date.now();
      const qualityData = qualityMain ? {
        ...qualityMain,
        finishing: finishingData || [],
        performance: performanceData || [],
        construction: constructionData || []
      } : null;
      const test6Duration = Date.now() - test6Start;

      allResults.push({
        testName: '7. Montagem do Objeto Completo',
        success: !!qualityData,
        data: {
          hasQualityData: !!qualityData,
          fabric_id: qualityData?.fabric_id,
          finishing_count: Array.isArray(qualityData?.finishing) ? qualityData.finishing.length : 0,
          performance_count: Array.isArray(qualityData?.performance) ? qualityData.performance.length : 0,
          construction_count: Array.isArray(qualityData?.construction) ? qualityData.construction.length : 0,
          fullData: qualityData
        },
        error: null,
        duration: test6Duration
      });

      // 8. TESTE: Mapear para qualitySelection
      console.log('🔍 [Diagnostics] TESTE 7: Mapeando para qualitySelection...');
      const test7Start = Date.now();
      let qualitySelection = null;
      
      if (qualityData) {
        const fabricMatrix = Array.isArray(qualityData.fabric_matrix) 
          ? qualityData.fabric_matrix[0] 
          : qualityData.fabric_matrix;
        const fabricId = qualityData.fabric_id || (fabricMatrix as any)?.id || null;
        const finishingIds = Array.isArray(qualityData.finishing)
          ? qualityData.finishing.map((f: any) => f.finishing_id).filter((id: any) => id)
          : [];
        const performanceIds = Array.isArray(qualityData.performance)
          ? qualityData.performance.map((p: any) => p.performance_id).filter((id: any) => id)
          : [];
        const constructionIds = Array.isArray(qualityData.construction)
          ? qualityData.construction.map((c: any) => c.construction_id).filter((id: any) => id)
          : [];
        
        qualitySelection = {
          fabricId,
          finishingIds,
          performanceIds,
          constructionIds,
          grammageWeight: qualityData.grammage_weight || undefined,
          grammageUnit: qualityData.grammage_unit || undefined,
        };
      }
      const test7Duration = Date.now() - test7Start;

      allResults.push({
        testName: '8. Mapeamento para qualitySelection',
        success: !!qualitySelection,
        data: qualitySelection,
        error: null,
        duration: test7Duration
      });

    } catch (error: any) {
      allResults.push({
        testName: '❌ ERRO GERAL',
        success: false,
        data: null,
        error: {
          message: error.message,
          stack: error.stack
        },
        duration: 0
      });
    }

    setResults(allResults);
    setIsRunning(false);
  };

  return (
    <div className={s['quality-diagnostics']}>
      <div className={s['diagnostics-header']}>
        <h2>🔍 Diagnóstico de Qualidade</h2>
        <p>Teste as queries de qualidade de forma isolada para identificar problemas</p>
      </div>

      <div className={s['diagnostics-controls']}>
        <div className={s['control-group']}>
          <label htmlFor="product-id">Product ID:</label>
          <input
            id="product-id"
            type="text"
            value={productId}
            onChange={(e) => setProductId(e.target.value)}
            placeholder="Digite o ID do produto"
            disabled={isRunning}
          />
        </div>
        <button
          onClick={runDiagnostics}
          disabled={isRunning || !productId}
          className={s['run-button']}
        >
          {isRunning ? '🔄 Executando...' : '▶️ Executar Diagnóstico'}
        </button>
      </div>

      {sessionInfo && (
        <div className={s['session-info']}>
          <h3>📋 Informações de Sessão</h3>
          <pre>{JSON.stringify(sessionInfo, null, 2)}</pre>
        </div>
      )}

      {results.length > 0 && (
        <div className={s['diagnostics-results']}>
          <h3>📊 Resultados dos Testes</h3>
          {results.map((result, index) => (
            <div
              key={index}
              className={`${s['test-result']} ${result.success ? s.success : s.error}`}
            >
              <div className={s['test-header']}>
                <span className={s['test-status']}>
                  {result.success ? '✅' : '❌'}
                </span>
                <span className={s['test-name']}>{result.testName}</span>
                <span className={s['test-duration']}>{result.duration}ms</span>
              </div>

              {result.data && (
                <div className={s['test-data']}>
                  <strong>Dados:</strong>
                  <pre>{JSON.stringify(result.data, null, 2)}</pre>
                </div>
              )}

              {result.error && (
                <div className={s['test-error']}>
                  <strong>Erro:</strong>
                  <pre>{JSON.stringify(result.error, null, 2)}</pre>
                </div>
              )}
            </div>
          ))}
        </div>
      )}

      <div className={s['diagnostics-summary']}>
        {results.length > 0 && (
          <>
            <h3>📈 Resumo</h3>
            <div className={s['summary-stats']}>
              <div className={s.stat}>
                <span className={s['stat-label']}>Total de Testes:</span>
                <span className={s['stat-value']}>{results.length}</span>
              </div>
              <div className={s.stat}>
                <span className={s['stat-label']}>Sucessos:</span>
                <span className={`${s['stat-value']} ${s.success}`}>
                  {results.filter(r => r.success).length}
                </span>
              </div>
              <div className={s.stat}>
                <span className={s['stat-label']}>Falhas:</span>
                <span className={`${s['stat-value']} ${s.error}`}>
                  {results.filter(r => !r.success).length}
                </span>
              </div>
              <div className={s.stat}>
                <span className={s['stat-label']}>Tempo Total:</span>
                <span className={s['stat-value']}>
                  {results.reduce((sum, r) => sum + r.duration, 0)}ms
                </span>
              </div>
            </div>
          </>
        )}
      </div>
    </div>
  );
};
