(function () {
  'use strict';

  if (typeof window === 'undefined' || typeof document === 'undefined') return;
  if (window.__wsBatchDeleteBridgeInstalled) return;
  window.__wsBatchDeleteBridgeInstalled = true;

  document.addEventListener('ws-batch-delete-req', function (ev) {
    var payload;
    try {
      payload = typeof ev.detail === 'string' ? JSON.parse(ev.detail) : ev.detail;
    } catch (e) {
      return;
    }
    if (!payload || !payload.requestId) return;

    var hasInterface = typeof window.Interface !== 'undefined' && typeof window.Interface.getAsynData === 'function';
    document.dispatchEvent(new CustomEvent('ws-batch-delete-ack', {
      detail: JSON.stringify({ requestId: payload.requestId, supported: hasInterface })
    }));
    if (!hasInterface) return;

    var items = Array.isArray(payload.items) ? payload.items : [];
    var total = items.length;
    var successIds = [];
    var failed = [];
    var lastPage = (items[0] && items[0].page) || 1;
    var idx = 0;

    function finish() {
      if (successIds.length > 0) {
        if (Array.isArray(window.mergerProposalId)) {
          window.mergerProposalId = window.mergerProposalId.filter(function (id) {
            return successIds.indexOf(String(id)) === -1;
          });
        }
        if (window.seletStatus == 2 && typeof window.tabClick === 'function') {
          window.tabClick(2, 2, '查看', 1, lastPage);
        } else if ((window.seletStatus == 0 || window.seletStatus == 1) && typeof window.jxzList === 'function') {
          window.jxzList(lastPage);
        } else if (window.seletStatus == 4 && typeof window.tabClick === 'function') {
          window.tabClick(4, 4, '查看', 3, lastPage);
        }
      }
      document.dispatchEvent(new CustomEvent('ws-batch-delete-done', {
        detail: JSON.stringify({
          requestId: payload.requestId,
          successIds: successIds,
          failed: failed
        })
      }));
    }

    function next() {
      if (idx >= total) {
        finish();
        return;
      }
      var item = items[idx++];
      var endpoint = item.groupId
        ? 'deleteMultipleProposal'
        : (window.seletStatus == 4 ? 'deleteTemplateProposal' : 'deleteProposal');
      var paramData = {
        groupId: item.groupId,
        proposalId: item.propId,
        stepNum: item.stepNum
      };
      window.Interface.getAsynData('rest/proposal/' + endpoint, paramData, function () {
        successIds.push(String(item.propId));
        document.dispatchEvent(new CustomEvent('ws-batch-delete-progress', {
          detail: JSON.stringify({
            requestId: payload.requestId,
            done: idx,
            total: total,
            propId: item.propId,
            ok: true
          })
        }));
        next();
      }, function (err) {
        failed.push({
          propId: item.propId,
          message: (err && err.message) ? err.message : '请求异常'
        });
        document.dispatchEvent(new CustomEvent('ws-batch-delete-progress', {
          detail: JSON.stringify({
            requestId: payload.requestId,
            done: idx,
            total: total,
            propId: item.propId,
            ok: false
          })
        }));
        next();
      }, true);
    }

    next();
  });
})();
