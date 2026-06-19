import { defineStore } from 'pinia';
import { ref, computed } from 'vue';
import type {
  Sequence,
  AlignmentResult,
  GCContent,
  PhyloNode,
  AlignmentHistory,
  GCHistory,
  PhyloTreeHistory
} from '../types';
import {
  needlemanWunsch,
  smithWaterman,
  calculateGCContent,
  calculateDistanceMatrix,
  buildNJTree,
  MOCK_SEQUENCES
} from '../utils/alignment';

const MAX_HISTORY = 10;

export const useSequenceStore = defineStore('sequence', () => {
  const sequences = ref<Sequence[]>([]);
  const alignmentResult = ref<AlignmentResult | null>(null);
  const currentAlgorithm = ref<'nw' | 'sw'>('nw');
  const gcData = ref<GCContent[]>([]);
  const phyloTree = ref<PhyloNode | null>(null);
  const selectedSeq1 = ref<string>('');
  const selectedSeq2 = ref<string>('');

  const alignmentHistory = ref<AlignmentHistory[]>([]);
  const gcHistory = ref<GCHistory[]>([]);
  const phyloTreeHistory = ref<PhyloTreeHistory[]>([]);

  const activeAlignmentId = ref<string>('');
  const activeGcId = ref<string>('');
  const activePhyloTreeId = ref<string>('');

  const alignmentIdentity = computed(() => {
    return alignmentResult.value ? alignmentResult.value.identity : 0;
  });

  const alignmentScore = computed(() => {
    return alignmentResult.value ? alignmentResult.value.score : 0;
  });

  function addSequence(id: string, name: string, data: string) {
    sequences.value.push({
      id,
      name,
      data: data.toUpperCase().replace(/[^ACGT]/g, ''),
      length: data.length
    });
  }

  function removeSequence(id: string) {
    sequences.value = sequences.value.filter(s => s.id !== id);
  }

  function runAlignment(seq1Id: string, seq2Id: string, algorithm: 'nw' | 'sw') {
    const s1 = sequences.value.find(s => s.id === seq1Id);
    const s2 = sequences.value.find(s => s.id === seq2Id);

    if (!s1 || !s2) return;

    currentAlgorithm.value = algorithm;

    let result: AlignmentResult;
    if (algorithm === 'nw') {
      result = needlemanWunsch(s1.data, s2.data);
    } else {
      result = smithWaterman(s1.data, s2.data);
    }
    alignmentResult.value = result;

    const historyItem: AlignmentHistory = {
      id: 'aln-' + Date.now(),
      seq1Id,
      seq2Id,
      seq1Name: s1.name,
      seq2Name: s2.name,
      algorithm,
      result,
      createdAt: Date.now()
    };
    alignmentHistory.value.unshift(historyItem);
    if (alignmentHistory.value.length > MAX_HISTORY) {
      alignmentHistory.value.pop();
    }
    activeAlignmentId.value = historyItem.id;
  }

  function loadMockSequences() {
    sequences.value = [];
    for (const mock of MOCK_SEQUENCES) {
      addSequence(mock.id, mock.name, mock.data);
    }
    selectedSeq1.value = MOCK_SEQUENCES[0].id;
    selectedSeq2.value = MOCK_SEQUENCES[1].id;
  }

  function buildTree() {
    if (sequences.value.length < 2) return;

    const seqData = sequences.value.map(s => ({ name: s.name, data: s.data }));
    const distMatrix = calculateDistanceMatrix(seqData);
    const names = sequences.value.map(s => s.name);
    const tree = buildNJTree(distMatrix, names);
    phyloTree.value = tree;

    const historyItem: PhyloTreeHistory = {
      id: 'phylo-' + Date.now(),
      seqCount: sequences.value.length,
      seqNames: names,
      tree,
      createdAt: Date.now()
    };
    phyloTreeHistory.value.unshift(historyItem);
    if (phyloTreeHistory.value.length > MAX_HISTORY) {
      phyloTreeHistory.value.pop();
    }
    activePhyloTreeId.value = historyItem.id;
  }

  function analyzeGC(seqId: string, windowSize: number) {
    const seq = sequences.value.find(s => s.id === seqId);
    if (!seq) return;
    const data = calculateGCContent(seq.data, windowSize);
    gcData.value = data;

    const historyItem: GCHistory = {
      id: 'gc-' + Date.now(),
      seqId,
      seqName: seq.name,
      windowSize,
      data,
      createdAt: Date.now()
    };
    gcHistory.value.unshift(historyItem);
    if (gcHistory.value.length > MAX_HISTORY) {
      gcHistory.value.pop();
    }
    activeGcId.value = historyItem.id;
  }

  function switchAlignmentHistory(id: string) {
    const item = alignmentHistory.value.find(h => h.id === id);
    if (item) {
      alignmentResult.value = item.result;
      currentAlgorithm.value = item.algorithm;
      selectedSeq1.value = item.seq1Id;
      selectedSeq2.value = item.seq2Id;
      activeAlignmentId.value = id;
    }
  }

  function switchGcHistory(id: string) {
    const item = gcHistory.value.find(h => h.id === id);
    if (item) {
      gcData.value = item.data;
      activeGcId.value = id;
    }
  }

  function switchPhyloTreeHistory(id: string) {
    const item = phyloTreeHistory.value.find(h => h.id === id);
    if (item) {
      phyloTree.value = item.tree;
      activePhyloTreeId.value = id;
    }
  }

  function deleteAlignmentHistory(id: string) {
    const index = alignmentHistory.value.findIndex(h => h.id === id);
    if (index > -1) {
      alignmentHistory.value.splice(index, 1);
      if (activeAlignmentId.value === id) {
        if (alignmentHistory.value.length > 0) {
          switchAlignmentHistory(alignmentHistory.value[0].id);
        } else {
          alignmentResult.value = null;
          activeAlignmentId.value = '';
        }
      }
    }
  }

  function deleteGcHistory(id: string) {
    const index = gcHistory.value.findIndex(h => h.id === id);
    if (index > -1) {
      gcHistory.value.splice(index, 1);
      if (activeGcId.value === id) {
        if (gcHistory.value.length > 0) {
          switchGcHistory(gcHistory.value[0].id);
        } else {
          gcData.value = [];
          activeGcId.value = '';
        }
      }
    }
  }

  function deletePhyloTreeHistory(id: string) {
    const index = phyloTreeHistory.value.findIndex(h => h.id === id);
    if (index > -1) {
      phyloTreeHistory.value.splice(index, 1);
      if (activePhyloTreeId.value === id) {
        if (phyloTreeHistory.value.length > 0) {
          switchPhyloTreeHistory(phyloTreeHistory.value[0].id);
        } else {
          phyloTree.value = null;
          activePhyloTreeId.value = '';
        }
      }
    }
  }

  function formatTime(timestamp: number): string {
    const d = new Date(timestamp);
    const h = d.getHours().toString().padStart(2, '0');
    const m = d.getMinutes().toString().padStart(2, '0');
    const s = d.getSeconds().toString().padStart(2, '0');
    return `${h}:${m}:${s}`;
  }

  return {
    sequences,
    alignmentResult,
    currentAlgorithm,
    gcData,
    phyloTree,
    selectedSeq1,
    selectedSeq2,
    alignmentHistory,
    gcHistory,
    phyloTreeHistory,
    activeAlignmentId,
    activeGcId,
    activePhyloTreeId,
    alignmentIdentity,
    alignmentScore,
    addSequence,
    removeSequence,
    runAlignment,
    loadMockSequences,
    buildTree,
    analyzeGC,
    switchAlignmentHistory,
    switchGcHistory,
    switchPhyloTreeHistory,
    deleteAlignmentHistory,
    deleteGcHistory,
    deletePhyloTreeHistory,
    formatTime
  };
});
