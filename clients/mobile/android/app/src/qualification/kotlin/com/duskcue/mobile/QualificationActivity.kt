// Duskcue — Self-hosted media streaming server
// Copyright (C) 2026-2026 Duskcue Contributors
// Licensed under AGPL-3.0. See LICENSE for details.

package com.duskcue.mobile

import java.io.File
import io.flutter.embedding.engine.FlutterEngine
import io.flutter.embedding.engine.FlutterShellArgs
import io.flutter.plugin.common.MethodChannel
import org.json.JSONObject
import com.duskcue.mobile.ambient.AmbientNativeProbe
import com.duskcue.mobile.ambient.AmbientScopeProbe
import com.duskcue.mobile.ambient.AmbientOutput
import com.duskcue.mobile.ambient.AmbientApplication
import com.duskcue.mobile.ambient.AmbientFailure
import com.duskcue.mobile.ambient.AmbientNotificationProbe
import android.os.Handler
import android.os.Looper
import java.util.concurrent.atomic.AtomicBoolean

class QualificationActivity : MainActivity() {
    private val ambientProbePending = AtomicBoolean()
    private fun privateBootstrap(): String {
        val bootstrap = File(noBackupFilesDir, "playback-bootstrap.json")
        check(bootstrap.isFile && bootstrap.length() in 1..4096)
        val data = bootstrap.inputStream().use { it.readNBytes(4097) }
        check(data.size <= 4096)
        return String(data, Charsets.UTF_8)
    }

    override fun getFlutterShellArgs(): FlutterShellArgs {
        val args = super.getFlutterShellArgs()
        val port = JSONObject(privateBootstrap()).getInt("vm_service_port")
        check(port in 1024..65535)
        args.add("--vm-service-port=$port")
        return args
    }

    override fun configureFlutterEngine(flutterEngine: FlutterEngine) {
        super.configureFlutterEngine(flutterEngine)
        check(applicationContext.packageName == "com.duskcue.mobile.qualification")
        val bootstrap = File(noBackupFilesDir, "playback-bootstrap.json")
        val storage = QualificationStorage(applicationContext)
        val notifications = AmbientNotificationProbe(applicationContext)
        MethodChannel(flutterEngine.dartExecutor.binaryMessenger, "duskcue/qualification").setMethodCallHandler { call, result ->
            try {
                when (call.method) {
                    "bootstrap" -> {
                        result.success(privateBootstrap())
                    }
                    "clearBootstrap" -> {
                        check(!bootstrap.exists() || bootstrap.delete())
                        check(!bootstrap.exists())
                        result.success(null)
                    }
                    "storageProbe" -> result.success(storage.probe())
                    "storageCorrupt" -> result.success(storage.corrupt())
                    "storageRestore" -> { storage.restore(); result.success(null) }
                    "ambientFixtureCa" -> result.success(resources.openRawResource(R.raw.ambient_fixture_ca).use { it.readNBytes(4096) })
                    "ambientHostReleased" -> result.success(AmbientApplication.owner(applicationContext).host == null)
                    "ambientScopeArm" -> { AmbientScopeProbe.arm(call.arguments as String); result.success(null) }
                    "ambientScopeObserved" -> result.success(AmbientScopeProbe.observed(
                        AmbientApplication.owner(applicationContext), call.arguments == true))
                    "ambientScopeRelease" -> { AmbientScopeProbe.release(); result.success(null) }
                    "ambientLeaseDiagnostics" -> {
                        val owner = AmbientApplication.owner(applicationContext)
                        result.success(synchronized(owner.lock) {
                            val rt = owner.runtime
                            val output = rt?.output
                            val release = AmbientOutput.ReleaseStep.entries.associate { "release_${it.name}" to (output?.failedStep == it) }
                            release + mapOf("frames_seen" to (output?.renderedFrames == true),
                                "lost" to (rt?.leaseLost == true), "lease_idle" to (rt?.lease?.idle() == true),
                                "journal_idle" to (!owner.journal.pending() && !owner.journal.failed),
                                "output_closed" to (rt?.output == null && owner.outputs.isEmpty()),
                                "quarantined" to owner.quarantined, "network_failed" to owner.http.failed,
                                "network_idle" to owner.http.drainRegular().isDone, "cleanup_idle" to (owner.cleanup.count() == 0),
                                "sample_idle" to (owner.sampling.count() == 0), "checkpoint_idle" to (owner.checkpoints.count() == 0))
                        })
                    }
                    "ambientLeaseDetached" -> {
                        val owner = AmbientApplication.owner(applicationContext)
                        result.success(synchronized(owner.lock) {
                            val rt = owner.runtime
                            rt != null && rt.leaseLost && rt.requiresPlay && rt.lease?.idle() == true &&
                                rt.output == null && rt.sample == null && owner.mediaSession() == null &&
                                owner.outputs.isEmpty() && owner.cleanup.count() == 0 && owner.sampling.count() == 0 &&
                                owner.checkpoints.count() == 0 && owner.http.drainRegular().isDone &&
                                !owner.quarantined && !owner.http.failed
                        })
                    }
                    "ambientJournalStart", "ambientJournalSeek", "ambientJournalStop" -> {
                        AmbientApplication.owner(applicationContext).journal.read().result.whenComplete { record, error ->
                            Handler(Looper.getMainLooper()).post {
                                if (error != null) result.error("JOURNAL_READ", "Ambient journal read was not confirmed", null)
                                else if (call.method == "ambientJournalStart") result.success(record?.start)
                                else if (call.method == "ambientJournalStop") result.success(record?.let {
                                    mapOf("start" to it.start, "output" to it.output, "phase" to it.phase)
                                })
                                else result.success(record?.let { mapOf("start" to it.start, "operation" to it.operation, "output" to it.output) })
                            }
                        }
                    }
                    "ambientNotificationCapture" -> {
                        val args = call.arguments as Map<*, *>
                        result.success(notifications.capture(args["start"] as String, args["output"] as String))
                    }
                    "ambientNotificationSend" -> {
                        val args = call.arguments as Map<*, *>
                        notifications.send(args["index"] as Int, args["dismiss"] as Boolean).whenComplete { _, error ->
                            if (error == null) result.success(null)
                            else result.error((error as? AmbientFailure)?.code ?: "NOTIFICATION_DISPATCH", "Native notification dispatch unconfirmed", null)
                        }
                    }
                    "ambientNotificationClear" -> { notifications.clear(); result.success(null) }
                    "ambientProbe" -> {
                        check(ambientProbePending.compareAndSet(false, true))
                        Thread({
                            val outcome = runCatching { AmbientNativeProbe(applicationContext).run(JSONObject(privateBootstrap())) }
                            Handler(Looper.getMainLooper()).post {
                                ambientProbePending.set(false)
                                outcome.fold({ result.success(it) }, { result.error((it as? AmbientFailure)?.code ?: "AMBIENT_PROBE", "Native ambient probe failed", null) })
                            }
                        }, "ambient-probe-owner").start()
                    }
                    else -> result.notImplemented()
                }
            } catch (_: Exception) { result.error("QUALIFICATION_BOOTSTRAP", "Private qualification bootstrap unavailable", null) }
        }
    }
}
