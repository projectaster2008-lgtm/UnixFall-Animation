(module
  ;; 4 pages = 256 KiB linear WASM memory exposed directly to JS TypedArrays
  (memory (export "memory") 4)

  (func $clampf (param $v f32) (param $lo f32) (param $hi f32) (result f32)
    (if (result f32) (f32.lt (local.get $v) (local.get $lo))
      (then (local.get $lo))
      (else
        (if (result f32) (f32.gt (local.get $v) (local.get $hi))
          (then (local.get $hi))
          (else (local.get $v))
        )
      )
    )
  )

  ;; Fast deterministic sine approximation matching forest_sim.cpp
  (func $fast_sin (param $x f32) (result f32)
    (local $t f32)
    (local $u f32)
    (local $u2 f32)
    (local $u3 f32)
    (local $u5 f32)
    (local $u7 f32)

    (local.set $t (f32.mul (local.get $x) (f32.const 0.159154943)))
    (local.set $t (f32.sub (local.get $t) (f32.floor (local.get $t))))
    (local.set $u (f32.sub (f32.mul (local.get $t) (f32.const 6.283185307)) (f32.const 3.141592654)))

    (if (f32.gt (local.get $u) (f32.const 1.570796327))
      (then (local.set $u (f32.sub (f32.const 3.141592654) (local.get $u))))
      (else
        (if (f32.lt (local.get $u) (f32.const -1.570796327))
          (then (local.set $u (f32.sub (f32.const -3.141592654) (local.get $u))))
        )
      )
    )

    (local.set $u2 (f32.mul (local.get $u) (local.get $u)))
    (local.set $u3 (f32.mul (local.get $u2) (local.get $u)))
    (local.set $u5 (f32.mul (local.get $u3) (local.get $u2)))
    (local.set $u7 (f32.mul (local.get $u5) (local.get $u2)))

    (f32.sub
      (f32.add
        (f32.sub (local.get $u) (f32.mul (local.get $u3) (f32.const 0.16666667)))
        (f32.mul (local.get $u5) (f32.const 0.008333333))
      )
      (f32.mul (local.get $u7) (f32.const 0.0001984127))
    )
  )

  (func $fast_cos (param $x f32) (result f32)
    (call $fast_sin (f32.add (local.get $x) (f32.const 1.570796327)))
  )

  ;; Clearing heightfield matching forest_sim.cpp ground_height_at
  (func $ground_height_at (export "ground_height_at") (param $x f32) (param $z f32) (result f32)
    (local $dx f32)
    (local $dz f32)
    (local $pondNorm f32)
    (local $basin f32)
    (local $r f32)
    (local $t f32)
    (local $slope f32)
    (local $mound f32)
    (local $wave f32)

    (local.set $dx (f32.div (f32.sub (local.get $x) (f32.const 1.6)) (f32.const 4.3)))
    (local.set $dz (f32.div (f32.sub (local.get $z) (f32.const 0.3)) (f32.const 2.35)))
    (local.set $pondNorm (f32.add (f32.mul (local.get $dx) (local.get $dx)) (f32.mul (local.get $dz) (local.get $dz))))

    (if (f32.lt (local.get $pondNorm) (f32.const 1.2))
      (then
        (local.set $basin (f32.sub (f32.const 1.0) (f32.div (local.get $pondNorm) (f32.const 1.2))))
        (return (f32.mul (f32.const -0.24) (f32.max (local.get $basin) (f32.const 0.0))))
      )
    )

    (local.set $r (f32.sqrt (f32.add (f32.mul (local.get $x) (local.get $x)) (f32.mul (local.get $z) (local.get $z)))))
    (local.set $slope (f32.const 0.0))
    (if (f32.gt (local.get $r) (f32.const 12.0))
      (then
        (local.set $t (f32.mul (f32.sub (local.get $r) (f32.const 12.0)) (f32.const 0.16)))
        (local.set $slope (call $clampf (f32.mul (local.get $t) (f32.sqrt (local.get $t))) (f32.const 0.0) (f32.const 4.2)))
      )
    )

    (local.set $mound (f32.const 0.0))
    (if (f32.gt (local.get $r) (f32.const 6.0))
      (then
        (local.set $wave
          (f32.mul
            (f32.mul
              (call $fast_sin (f32.add (f32.mul (local.get $x) (f32.const 0.18)) (f32.const 0.6)))
              (call $fast_cos (f32.mul (local.get $z) (f32.const 0.21)))
            )
            (f32.const 0.22)
          )
        )
        (local.set $mound
          (f32.mul
            (local.get $wave)
            (call $clampf (f32.div (f32.sub (local.get $r) (f32.const 6.0)) (f32.const 6.0)) (f32.const 0.0) (f32.const 1.0))
          )
        )
      )
    )

    (f32.add (local.get $slope) (local.get $mound))
  )

  ;; Generates smooth terrain vertices + analytical finite-difference normals
  (func (export "generate_terrain") (param $outPos i32) (param $outNorm i32) (param $segs i32) (param $worldSize f32)
    (local $iz i32)
    (local $ix i32)
    (local $idx i32)
    (local $invSegs f32)
    (local $gx f32)
    (local $gy f32)
    (local $gz f32)
    (local $nx f32)
    (local $ny f32)
    (local $nz f32)
    (local $invLen f32)
    (local $off i32)

    (local.set $invSegs (f32.div (f32.const 1.0) (f32.convert_i32_s (local.get $segs))))
    (local.set $idx (i32.const 0))
    (local.set $iz (i32.const 0))

    (loop $z_loop
      (if (i32.le_s (local.get $iz) (local.get $segs))
        (then
          (local.set $gz
            (f32.mul
              (f32.add (f32.const -0.5) (f32.mul (f32.convert_i32_s (local.get $iz)) (local.get $invSegs)))
              (local.get $worldSize)
            )
          )
          (local.set $ix (i32.const 0))
          (loop $x_loop
            (if (i32.le_s (local.get $ix) (local.get $segs))
              (then
                (local.set $gx
                  (f32.mul
                    (f32.add (f32.const -0.5) (f32.mul (f32.convert_i32_s (local.get $ix)) (local.get $invSegs)))
                    (local.get $worldSize)
                  )
                )
                (local.set $gy (call $ground_height_at (local.get $gx) (local.get $gz)))
                (local.set $off (i32.mul (local.get $idx) (i32.const 12)))

                (f32.store (i32.add (local.get $outPos) (local.get $off)) (local.get $gx))
                (f32.store (i32.add (i32.add (local.get $outPos) (local.get $off)) (i32.const 4)) (local.get $gy))
                (f32.store (i32.add (i32.add (local.get $outPos) (local.get $off)) (i32.const 8)) (local.get $gz))

                (local.set $nx
                  (f32.sub
                    (call $ground_height_at (f32.sub (local.get $gx) (f32.const 0.35)) (local.get $gz))
                    (call $ground_height_at (f32.add (local.get $gx) (f32.const 0.35)) (local.get $gz))
                  )
                )
                (local.set $ny (f32.const 0.70))
                (local.set $nz
                  (f32.sub
                    (call $ground_height_at (local.get $gx) (f32.sub (local.get $gz) (f32.const 0.35)))
                    (call $ground_height_at (local.get $gx) (f32.add (local.get $gz) (f32.const 0.35)))
                  )
                )
                (local.set $invLen
                  (f32.div (f32.const 1.0)
                    (f32.sqrt
                      (f32.add
                        (f32.add (f32.mul (local.get $nx) (local.get $nx)) (f32.mul (local.get $ny) (local.get $ny)))
                        (f32.mul (local.get $nz) (local.get $nz))
                      )
                    )
                  )
                )

                (f32.store (i32.add (local.get $outNorm) (local.get $off)) (f32.mul (local.get $nx) (local.get $invLen)))
                (f32.store (i32.add (i32.add (local.get $outNorm) (local.get $off)) (i32.const 4)) (f32.mul (local.get $ny) (local.get $invLen)))
                (f32.store (i32.add (i32.add (local.get $outNorm) (local.get $off)) (i32.const 8)) (f32.mul (local.get $nz) (local.get $invLen)))

                (local.set $idx (i32.add (local.get $idx) (i32.const 1)))
                (local.set $ix (i32.add (local.get $ix) (i32.const 1)))
                (br $x_loop)
              )
            )
          )
          (local.set $iz (i32.add (local.get $iz) (i32.const 1)))
          (br $z_loop)
        )
      )
    )
  )

  ;; Smooth organic sphere displacement for rocks & tree canopies
  (func (export "deform_organic_mesh") (param $posPtr i32) (param $vertCount i32) (param $seed f32) (param $amp f32) (param $freq f32)
    (local $i i32)
    (local $off i32)
    (local $x f32)
    (local $y f32)
    (local $z f32)
    (local $len f32)
    (local $n1 f32)
    (local $n2 f32)
    (local $scale f32)

    (local.set $i (i32.const 0))
    (loop $v_loop
      (if (i32.lt_s (local.get $i) (local.get $vertCount))
        (then
          (local.set $off (i32.add (local.get $posPtr) (i32.mul (local.get $i) (i32.const 12))))
          (local.set $x (f32.load (local.get $off)))
          (local.set $y (f32.load (i32.add (local.get $off) (i32.const 4))))
          (local.set $z (f32.load (i32.add (local.get $off) (i32.const 8))))
          (local.set $len
            (f32.sqrt
              (f32.add
                (f32.add (f32.mul (local.get $x) (local.get $x)) (f32.mul (local.get $y) (local.get $y)))
                (f32.mul (local.get $z) (local.get $z))
              )
            )
          )
          (if (f32.gt (local.get $len) (f32.const 0.00001))
            (then
              (local.set $n1
                (f32.mul
                  (f32.mul
                    (call $fast_sin (f32.add (f32.mul (local.get $x) (local.get $freq)) (local.get $seed)))
                    (call $fast_cos (f32.sub (f32.mul (local.get $y) (f32.mul (local.get $freq) (f32.const 1.17))) (f32.mul (local.get $seed) (f32.const 0.5))))
                  )
                  (call $fast_sin (f32.add (f32.mul (local.get $z) (f32.mul (local.get $freq) (f32.const 0.91))) (f32.mul (local.get $seed) (f32.const 1.3))))
                )
              )
              (local.set $n2
                (f32.mul
                  (call $fast_cos
                    (f32.add
                      (f32.sub
                        (f32.mul (local.get $x) (f32.mul (local.get $freq) (f32.const 2.1)))
                        (f32.mul (local.get $z) (f32.mul (local.get $freq) (f32.const 1.6)))
                      )
                      (local.get $seed)
                    )
                  )
                  (f32.const 0.45)
                )
              )
              (local.set $scale
                (f32.add (f32.const 1.0)
                  (f32.mul (local.get $amp)
                    (f32.add (f32.mul (local.get $n1) (f32.const 0.72)) (f32.mul (local.get $n2) (f32.const 0.28)))
                  )
                )
              )
              (f32.store (local.get $off) (f32.mul (local.get $x) (local.get $scale)))
              (f32.store (i32.add (local.get $off) (i32.const 4)) (f32.mul (local.get $y) (local.get $scale)))
              (f32.store (i32.add (local.get $off) (i32.const 8)) (f32.mul (local.get $z) (local.get $scale)))
            )
          )
          (local.set $i (i32.add (local.get $i) (i32.const 1)))
          (br $v_loop)
        )
      )
    )
  )

  ;; Computes 4x4 column-major instance matrices for all flowers directly into WASM memory
  (func (export "update_flora_instances")
    (param $outMatPtr i32) (param $specsPtr i32) (param $count i32)
    (param $originX f32) (param $originZ f32) (param $radius f32) (param $timeSec f32)
    (local $i i32)
    (local $sOff i32)
    (local $mOff i32)
    (local $x f32)
    (local $y f32)
    (local $z f32)
    (local $baseScale f32)
    (local $dx f32)
    (local $dz f32)
    (local $dist f32)
    (local $bloom f32)
    (local $s f32)
    (local $fi f32)
    (local $yaw f32)
    (local $sway f32)
    (local $cy f32)
    (local $sy f32)
    (local $cs f32)
    (local $ss f32)

    (local.set $i (i32.const 0))
    (loop $f_loop
      (if (i32.lt_s (local.get $i) (local.get $count))
        (then
          (local.set $sOff (i32.add (local.get $specsPtr) (i32.mul (local.get $i) (i32.const 16))))
          (local.set $x (f32.load (local.get $sOff)))
          (local.set $y (f32.load (i32.add (local.get $sOff) (i32.const 4))))
          (local.set $z (f32.load (i32.add (local.get $sOff) (i32.const 8))))
          (local.set $baseScale (f32.load (i32.add (local.get $sOff) (i32.const 12))))

          (local.set $dx (f32.sub (local.get $x) (local.get $originX)))
          (local.set $dz (f32.sub (local.get $z) (local.get $originZ)))
          (local.set $dist (f32.sqrt (f32.add (f32.mul (local.get $dx) (local.get $dx)) (f32.mul (local.get $dz) (local.get $dz)))))

          (if (f32.le (local.get $radius) (f32.const 0.1))
            (then (local.set $bloom (f32.const 0.0)))
            (else
              (local.set $bloom
                (call $clampf
                  (f32.div (f32.add (f32.sub (local.get $radius) (local.get $dist)) (f32.const 1.5)) (f32.const 2.2))
                  (f32.const 0.0)
                  (f32.const 1.0)
                )
              )
            )
          )

          (if (f32.gt (local.get $bloom) (f32.const 0.02))
            (then
              (local.set $s
                (f32.mul (local.get $baseScale) (f32.add (f32.const 0.15) (f32.mul (local.get $bloom) (f32.const 0.95))))
              )
            )
            (else (local.set $s (f32.const 0.0001)))
          )

          (local.set $fi (f32.convert_i32_s (local.get $i)))
          (local.set $yaw (f32.mul (local.get $fi) (f32.const 0.7)))
          (local.set $sway (f32.mul (call $fast_sin (f32.add (f32.mul (local.get $timeSec) (f32.const 1.4)) (local.get $fi))) (f32.const 0.08)))
          (local.set $cy (call $fast_cos (local.get $yaw)))
          (local.set $sy (call $fast_sin (local.get $yaw)))
          (local.set $cs (call $fast_cos (local.get $sway)))
          (local.set $ss (call $fast_sin (local.get $sway)))

          (local.set $mOff (i32.add (local.get $outMatPtr) (i32.mul (local.get $i) (i32.const 64))))
          (f32.store (local.get $mOff) (f32.mul (f32.mul (local.get $cy) (local.get $cs)) (local.get $s)))
          (f32.store (i32.add (local.get $mOff) (i32.const 4)) (f32.mul (local.get $ss) (local.get $s)))
          (f32.store (i32.add (local.get $mOff) (i32.const 8)) (f32.mul (f32.mul (f32.neg (local.get $sy)) (local.get $cs)) (local.get $s)))
          (f32.store (i32.add (local.get $mOff) (i32.const 12)) (f32.const 0.0))

          (f32.store (i32.add (local.get $mOff) (i32.const 16)) (f32.mul (f32.mul (f32.neg (local.get $cy)) (local.get $ss)) (local.get $s)))
          (f32.store (i32.add (local.get $mOff) (i32.const 20)) (f32.mul (local.get $cs) (local.get $s)))
          (f32.store (i32.add (local.get $mOff) (i32.const 24)) (f32.mul (f32.mul (local.get $sy) (local.get $ss)) (local.get $s)))
          (f32.store (i32.add (local.get $mOff) (i32.const 28)) (f32.const 0.0))

          (f32.store (i32.add (local.get $mOff) (i32.const 32)) (f32.mul (local.get $sy) (local.get $s)))
          (f32.store (i32.add (local.get $mOff) (i32.const 36)) (f32.const 0.0))
          (f32.store (i32.add (local.get $mOff) (i32.const 40)) (f32.mul (local.get $cy) (local.get $s)))
          (f32.store (i32.add (local.get $mOff) (i32.const 44)) (f32.const 0.0))

          (f32.store (i32.add (local.get $mOff) (i32.const 48)) (local.get $x))
          (f32.store (i32.add (local.get $mOff) (i32.const 52)) (local.get $y))
          (f32.store (i32.add (local.get $mOff) (i32.const 56)) (local.get $z))
          (f32.store (i32.add (local.get $mOff) (i32.const 60)) (f32.const 1.0))

          (local.set $i (i32.add (local.get $i) (i32.const 1)))
          (br $f_loop)
        )
      )
    )
  )

  ;; Updates 3D firefly / spirit ember positions directly in WASM memory
  (func (export "update_mote_positions")
    (param $outPosPtr i32) (param $count i32) (param $timeSec f32)
    (param $burstX f32) (param $burstZ f32) (param $burstStrength f32)
    (local $i i32)
    (local $fi f32)
    (local $speed f32)
    (local $angle f32)
    (local $rad f32)
    (local $mx f32)
    (local $my f32)
    (local $mz f32)
    (local $cycle f32)
    (local $pull f32)
    (local $off i32)

    (local.set $i (i32.const 0))
    (loop $m_loop
      (if (i32.lt_s (local.get $i) (local.get $count))
        (then
          (local.set $fi (f32.convert_i32_s (local.get $i)))
          (local.set $speed
            (f32.add (f32.const 0.28) (f32.mul (f32.convert_i32_s (i32.rem_s (local.get $i) (i32.const 5))) (f32.const 0.06)))
          )
          (local.set $angle (f32.add (f32.mul (local.get $timeSec) (local.get $speed)) (f32.mul (local.get $fi) (f32.const 0.85))))
          (local.set $rad
            (f32.add (f32.const 2.5) (f32.mul (f32.convert_i32_s (i32.rem_s (local.get $i) (i32.const 11))) (f32.const 1.15)))
          )
          (local.set $mx (f32.mul (call $fast_cos (local.get $angle)) (local.get $rad)))
          (local.set $mz
            (f32.sub
              (f32.mul (f32.mul (call $fast_sin (local.get $angle)) (local.get $rad)) (f32.const 0.72))
              (f32.const 0.5)
            )
          )
          (local.set $cycle (f32.add (f32.mul (local.get $timeSec) (f32.const 0.35)) (f32.mul (local.get $fi) (f32.const 0.37))))
          (local.set $my
            (f32.add (f32.const 0.55)
              (f32.sub (local.get $cycle) (f32.mul (f32.floor (f32.div (local.get $cycle) (f32.const 4.6))) (f32.const 4.6)))
            )
          )

          (if (f32.gt (local.get $burstStrength) (f32.const 0.01))
            (then
              (local.set $pull (f32.mul (local.get $burstStrength) (f32.const 0.35)))
              (local.set $mx
                (f32.add
                  (f32.mul (local.get $mx) (f32.sub (f32.const 1.0) (local.get $pull)))
                  (f32.mul
                    (f32.add (local.get $burstX) (f32.mul (call $fast_cos (f32.add (f32.mul (local.get $fi) (f32.const 1.7)) (f32.mul (local.get $timeSec) (f32.const 2.1)))) (f32.const 1.6)))
                    (local.get $pull)
                  )
                )
              )
              (local.set $mz
                (f32.add
                  (f32.mul (local.get $mz) (f32.sub (f32.const 1.0) (local.get $pull)))
                  (f32.mul
                    (f32.add (local.get $burstZ) (f32.mul (call $fast_sin (f32.add (f32.mul (local.get $fi) (f32.const 1.7)) (f32.mul (local.get $timeSec) (f32.const 2.1)))) (f32.const 1.6)))
                    (local.get $pull)
                  )
                )
              )
            )
          )

          (local.set $off (i32.add (local.get $outPosPtr) (i32.mul (local.get $i) (i32.const 12))))
          (f32.store (local.get $off) (local.get $mx))
          (f32.store (i32.add (local.get $off) (i32.const 4)) (local.get $my))
          (f32.store (i32.add (local.get $off) (i32.const 8)) (local.get $mz))

          (local.set $i (i32.add (local.get $i) (i32.const 1)))
          (br $m_loop)
        )
      )
    )
  )
)
